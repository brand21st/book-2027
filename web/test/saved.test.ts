import assert from "node:assert/strict";
import { test } from "node:test";
import { flip } from "../lib/saved";

const setStorage = (value: Pick<Storage, "getItem" | "setItem">) => Object.defineProperty(globalThis, "localStorage", { value, configurable: true });
const useStorage = (kept: Map<string, string>) => setStorage({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, value); } });
const refuse = () => { throw new Error("blocked"); };
const blockStorage = () => setStorage({ getItem: refuse, setItem: refuse });

test("saving reports what happened", () => {
  useStorage(new Map());
  assert.equal(flip("a"), "saved");
  assert.equal(flip("b"), "saved");
  assert.equal(flip("a"), "removed");
  assert.equal(localStorage.getItem("otla_saved"), "b");
});

test("blocked storage is reported, not hidden", () => {
  blockStorage();
  assert.equal(flip("a"), "failed");
});
