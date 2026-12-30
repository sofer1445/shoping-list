import { describe, expect, test } from "bun:test";
import { applyCompletion, getCompletionFields } from "../src/utils/itemCompletion";
import type { ShoppingItem } from "../src/components/shopping/types";

const item: ShoppingItem = {
  id: "item-1",
  name: "חלב",
  quantity: 1,
  category: "מוצרי חלב",
  completed: false,
  completed_at: null,
  completed_by: null,
};

describe("item completion", () => {
  test("marking records the completing user and one consistent timestamp", () => {
    const now = new Date("2026-12-30T09:00:00.000Z");
    expect(getCompletionFields(false, "user-1", now)).toEqual({
      completed: true,
      completed_at: "2026-12-30T09:00:00.000Z",
      completed_by: "user-1",
    });
  });

  test("unmarking clears completion metadata", () => {
    expect(getCompletionFields(true, "user-1")).toEqual({
      completed: false,
      completed_at: null,
      completed_by: null,
    });
  });

  test("optimistic completion changes only the selected item without mutating the source", () => {
    const other = { ...item, id: "item-2", name: "לחם" };
    const source = [item, other];
    const fields = getCompletionFields(false, "user-1", new Date("2026-12-30T09:00:00.000Z"));
    const result = applyCompletion(source, item.id, fields, true);
    expect(result[0]).toMatchObject({ ...fields, justCompleted: true });
    expect(result[1]).toEqual(other);
    expect(item.completed).toBe(false);
  });
});
