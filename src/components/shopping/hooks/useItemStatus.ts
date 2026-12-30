import { useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ShoppingItem } from "../types";
import { useAuth } from "@/components/AuthProvider";
import { useActivityLog } from "@/hooks/useActivityLog";
import { useToast } from "@/components/ui/use-toast";
import { applyCompletion, getCompletionFields, type CompletionFields } from "@/utils/itemCompletion";

const SAVE_TIMEOUT_MS = 12_000;

export const useItemStatus = (items: ShoppingItem[], setItems: React.Dispatch<React.SetStateAction<ShoppingItem[]>>) => {
  const { user } = useAuth();
  const { logActivity } = useActivityLog();
  const { toast } = useToast();
  const pending = useRef(new Set<string>());

  const toggleItem = async (id: string) => {
    const item = items.find((value) => value.id === id);
    if (!item || !user || pending.current.has(id)) return false;
    pending.current.add(id);

    const previous: CompletionFields = {
      completed: item.completed,
      completed_at: item.completed_at ?? null,
      completed_by: item.completed_by ?? null,
    };
    const fields = getCompletionFields(item.completed, user.id);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), SAVE_TIMEOUT_MS);

    // Give immediate feedback; a failed save restores the previous completion state.
    setItems((current) => applyCompletion(current, id, fields, fields.completed));

    try {
      const { error } = await supabase.from("shopping_items").update(fields)
        .eq("id", id).eq("completed", item.completed).select("id")
        .abortSignal(controller.signal).single();
      if (error) throw error;

      // A realtime response may have arrived while the save was in flight.
      setItems((current) => applyCompletion(current, id, fields, fields.completed));
      if (fields.completed) void logActivity("item_completed", { item_id: id, item_name: item.name });
      window.dispatchEvent(new CustomEvent("shopping-list-updated"));
      window.setTimeout(() => setItems((current) => current.map((value) => value.id === id
        ? { ...value, justCompleted: false } : value)), 3000);
      return true;
    } catch (error) {
      console.error("Error toggling item:", error);
      setItems((current) => current.map((value) => {
        const stillOptimistic = value.completed === fields.completed && value.completed_at === fields.completed_at;
        return value.id === id && stillOptimistic
          ? { ...value, ...previous, justCompleted: false }
          : value;
      }));
      toast({
        title: "הסימון לא נשמר",
        description: "בדוק את החיבור ונסה שוב. הפריט הוחזר למצב הקודם.",
        variant: "destructive",
      });
      return false;
    } finally {
      window.clearTimeout(timeout);
      pending.current.delete(id);
    }
  };
  return { toggleItem };
};
