import type { ShoppingItem } from "@/components/shopping/types";

export type CompletionFields = Pick<ShoppingItem, "completed" | "completed_at" | "completed_by">;

export const getCompletionFields = (
  currentlyCompleted: boolean,
  userId: string,
  now = new Date()
): CompletionFields => ({
  completed: !currentlyCompleted,
  completed_at: !currentlyCompleted ? now.toISOString() : null,
  completed_by: !currentlyCompleted ? userId : null,
});

export const applyCompletion = (
  items: ShoppingItem[],
  id: string,
  fields: CompletionFields,
  justCompleted = false
): ShoppingItem[] => items.map((item) =>
  item.id === id ? { ...item, ...fields, justCompleted } : item
);
