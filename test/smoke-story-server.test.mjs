import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

test("story server GET /health", { timeout: 120_000 }, async () => {
  process.env.STORY_SERVER_EMBED = "1";
  process.env.STORY_SERVER_PORT = "39875";
  const m = await import("../server/story-server.mjs");
  await m.startServer();
  try {
    const res = await new Promise((resolve, reject) => {
      http
        .get("http://127.0.0.1:39875/health", r => {
          const chunks = [];
          r.on("data", c => chunks.push(c));
          r.on("end", () =>
            resolve({ status: r.statusCode, text: Buffer.concat(chunks).toString() })
          );
        })
        .on("error", reject);
    });
    assert.equal(res.status, 200);
    const data = JSON.parse(res.text);
    assert.equal(data.ok, true);
    assert.equal(data.service, "toon-story-server");
  } finally {
    await m.stopStoryHttpServer();
  }
});
