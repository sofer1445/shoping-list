import { describe, expect, test } from "bun:test";
import { hasDuplicateItem, isDuplicateItemError, isValidQuantity, mergeAddedItem, normalizeItemName, parseBulkItems, prepareUniqueItems } from "../src/utils/shoppingValidation";
import { getFromLocalStorage, saveToLocalStorage } from "../src/utils/localStorageUtils";
import { createSafeAuthStorage } from "../src/utils/safeAuthStorage";
import { RecommendationSystem } from "../src/utils/RecommendationSystem";

describe("shopping edge cases", () => {
  test("single add rejects an existing name including purchased items", () => {
    expect(hasDuplicateItem([{ id: "1", name: " חלב " }], "חלב")).toBe(true);
  });
  test("bulk input skips duplicate lines within the same submission", () => {
    expect(parseBulkItems("חלב\nחלב 2\nלחם", []).entries).toEqual([{ name: "חלב", quantity: 1 }, { name: "לחם", quantity: 1 }]);
  });
  test("bulk duplicate comparison normalizes whitespace", () => {
    expect(parseBulkItems("נייר  טואלט", [{ name: " נייר טואלט " }]).duplicates).toBe(1);
  });
  test("item names with tabs and compatibility spaces share the same duplicate key", () => {
    expect(normalizeItemName("\tחלב\t")).toBe("חלב");
    expect(normalizeItemName("\u00A0חלב\u00A0")).toBe("חלב");
  });
  test("quantity must be a positive whole number", () => {
    for (const value of [0, -1, 1.5, NaN, Infinity]) expect(isValidQuantity(value)).toBe(false);
    expect(isValidQuantity(1)).toBe(true);
  });
  test("editing the same item is not a duplicate", () => {
    expect(hasDuplicateItem([{ id: "1", name: "חלב" }], "חלב", "1")).toBe(false);
  });
  test("list copies skip duplicate names without mutating archived source rows", () => {
    const source = [{ name: " חלב ", quantity: 1 }, { name: "חלב", quantity: 2 }];
    const original = JSON.stringify(source);
    const result = prepareUniqueItems(source);
    expect(result.entries).toEqual([{ name: "חלב", quantity: 1 }]);
    expect(result.duplicates).toBe(1);
    expect(JSON.stringify(source)).toBe(original);
  });
  test("copy actions do not insert invalid quantities", () => {
    const result = prepareUniqueItems([{ name: "לחם", quantity: 0 }, { name: "אורז", quantity: 2 }]);
    expect(result.entries).toEqual([{ name: "אורז", quantity: 2 }]);
    expect(result.invalid).toBe(1);
  });
  test("database duplicate errors are distinguished from connection failures", () => {
    expect(isDuplicateItemError({ code: "23505" })).toBe(true);
    expect(isDuplicateItemError({ code: "PGRST116" })).toBe(false);
  });
  test("realtime arriving before add response does not duplicate the same item", () => {
    expect(mergeAddedItem([{ id: "1", name: "חלב" }], { id: "1", name: "חלב" })).toEqual([{ id: "1", name: "חלב" }]);
  });
  test("invalid bulk quantities remain available for correction", () => {
    expect(parseBulkItems("לחם 0\nחלב 1.5", []).invalidLines).toEqual(["לחם 0", "חלב 1.5"]);
  });
  test("offline backups do not cross lists or accounts", () => {
    const storage = new Map<string, string>();
    globalThis.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value); } } as Storage;
    const items = [{ id: "1", name: "חלב", category: "מוצרי חלב", quantity: 1, completed: false }];
    saveToLocalStorage(items, "user-a", "list-a");
    expect(getFromLocalStorage("user-a", "list-a")).toEqual(items);
    expect(getFromLocalStorage("user-a", "list-b")).toEqual([]);
    expect(getFromLocalStorage("user-b", "list-a")).toEqual([]);
    storage.set("shopping_list_backup:user-a:list-a", '{"invalid":true}');
    expect(getFromLocalStorage("user-a", "list-a")).toEqual([]);
  });
  test("blocked browser storage does not break authentication storage", () => {
    globalThis.localStorage = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } } as unknown as Storage;
    const storage = createSafeAuthStorage();
    expect(storage.getItem("test-key")).toBeNull();
    storage.setItem("test-key", "test-value");
    expect(storage.getItem("test-key")).toBe("test-value");
    storage.removeItem("test-key");
    expect(storage.getItem("test-key")).toBeNull();
  });
  test("malformed recommendation backups do not crash product suggestions", () => {
    for (const stored of ["null", "[]", '{"חלב":null}', '{"חלב":{"לחם":{"count":"bad","lastPurchased":null}}}']) {
      globalThis.localStorage = { getItem: () => stored, setItem: () => {} } as unknown as Storage;
      const system = new RecommendationSystem();
      expect(system.getRecommendations("חלב")).toEqual([]);
      expect(system.getRecommendations("constructor")).toEqual([]);
    }
  });
});