import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStoryApiBase, normalizeLocalLlmBase } from "./url-normalize.mjs";

test("normalizeStoryApiBase", () => {
  assert.equal(normalizeStoryApiBase(""), "http://localhost:3847");
  assert.equal(normalizeStoryApiBase("localhost:3847/foo"), "http://localhost:3847/foo");
});

test("normalizeLocalLlmBase", () => {
  assert.equal(normalizeLocalLlmBase(""), "http://127.0.0.1:11434");
  assert.equal(normalizeLocalLlmBase("127.0.0.1:11434"), "http://127.0.0.1:11434");
});
