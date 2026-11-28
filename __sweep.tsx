import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { FocusMode } from "./src/components/shopping/FocusMode";
import { AddItemForm } from "./src/components/shopping/AddItemForm";
import { SmartSearch } from "./src/components/shopping/SmartSearch";
import { SmartRecommendations } from "./src/components/shopping/SmartRecommendations";
import { EditItemDialog } from "./src/components/shopping/EditItemDialog";
import type { ShoppingItem } from "./src/components/shopping/types";

const initial: ShoppingItem[] = [
  { id: "1", name: "חלב", quantity: 1, category: "מוצרי חלב", completed: false },
  { id: "2", name: "לחם", quantity: 1, category: "מזון", completed: false },
];
const categories = ["מזון", "ירקות ופירות", "מוצרי חלב", "ניקיון", "אחר"];
function Sweep({ scenario }: { scenario: string }) {
  const [items, setItems] = useState(scenario === "empty" ? [] : initial);
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [query, setQuery] = useState("");
  const add = async (item: Omit<ShoppingItem, "id" | "completed">) => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (item.name === "תקלה") throw new Error("test save rejected");
    setItems((previous) => [...previous, { ...item, id: String(Date.now()), completed: false }]);
    return true;
  };
  if (scenario === "add") return <div className="p-5"><AddItemForm categories={categories} items={items} onAdd={add} /><p role="status">{items.map((item) => item.name).join(",")}</p></div>;
  if (scenario === "search") return <div className="p-5"><SmartSearch searchQuery={query} items={items} onSearch={setQuery} onFilterByCategory={() => {}} /></div>;
  if (scenario === "recommendations") return <div className="p-5"><SmartRecommendations categories={categories} items={items} onAddItem={add} /></div>;
  return <div className="fixed inset-0 z-[60] flex flex-col bg-background" dir="rtl">
    <FocusMode items={items} total={items.length} done={items.filter((item) => item.completed).length} profiles={{}} onEdit={setEditing}
      onToggle={async (id) => { setItems((previous) => previous.map((item) => item.id === id ? { ...item, completed: true } : item)); return true; }}
      onFinish={() => { setItems([]); }} />
    <EditItemDialog item={editing} isOpen={!!editing} categories={categories} onClose={() => setEditing(null)} onSave={async (item) => {
      setItems((previous) => previous.map((previousItem) => previousItem.id === item.id ? item : previousItem));
      return true;
    }} />
  </div>;
}
export function mount(scenario: string) {
  const node = document.createElement("div");
  document.body.replaceChildren(node);
  createRoot(node).render(<Sweep scenario={scenario} />);
}