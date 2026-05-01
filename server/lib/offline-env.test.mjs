import test from "node:test";
import assert from "node:assert/strict";
import { envForcesOfflineAi } from "./offline-env.mjs";

test("envForcesOfflineAi: empty env is false", () => {
  assert.equal(envForcesOfflineAi({}), false);
});

test("envForcesOfflineAi: on-like values", () => {
  assert.equal(envForcesOfflineAi({ OFFLINE_AI: "1" }), true);
  assert.equal(envForcesOfflineAi({ OFFLINE_AI: "on" }), true);
  assert.equal(envForcesOfflineAi({ LOCAL_AI_MODE: "local" }), true);
});

test("envForcesOfflineAi: off-like values", () => {
  assert.equal(envForcesOfflineAi({ OFFLINE_AI: "0" }), false);
  assert.equal(envForcesOfflineAi({ OFFLINE_AI: "off" }), false);
  assert.equal(envForcesOfflineAi({ LOCAL_AI_MODE: "cloud" }), false);
});
