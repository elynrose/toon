import test from "node:test";
import assert from "node:assert/strict";
import { assertSafePublicDownloadUrl } from "../server/lib/download-url.mjs";

test("assertSafePublicDownloadUrl rejects localhost", async () => {
  await assert.rejects(
    () => assertSafePublicDownloadUrl("http://127.0.0.1/file.gguf"),
    /not allowed|private|public address/i
  );
});

test("assertSafePublicDownloadUrl rejects private hostnames", async () => {
  await assert.rejects(
    () => assertSafePublicDownloadUrl("http://localhost/model.gguf"),
    /not allowed/i
  );
});

test("assertSafePublicDownloadUrl accepts public https URLs", async () => {
  const url = await assertSafePublicDownloadUrl("https://example.com/model.gguf");
  assert.equal(url, "https://example.com/model.gguf");
});
