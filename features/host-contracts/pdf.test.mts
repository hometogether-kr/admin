import assert from "node:assert/strict";
import test from "node:test";
import { readBoundedPdf } from "./pdf-response";
test("PDF MIME·magic·최대 크기를 확인하고 원문 오류는 노출하지 않는다", async () => {
  const good = await readBoundedPdf(
    new Response("%PDF-1.7\nfixture", {
      headers: { "Content-Type": "application/pdf" },
    }),
  );
  assert.equal(new TextDecoder().decode(good), "%PDF-1.7\nfixture");
  for (const response of [
    new Response("<html>private</html>", {
      headers: { "Content-Type": "text/html" },
    }),
    new Response("not pdf", { headers: { "Content-Type": "application/pdf" } }),
    new Response("%PDF-1.7", {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": "10485761",
      },
    }),
  ])
    await assert.rejects(readBoundedPdf(response), /PDF response invalid/);
});
test("Content-Length를 속이거나 빠뜨린 응답도 실제 bytes 기준으로 제한한다", async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(10485761));
    },
    cancel() {
      cancelled = true;
    },
  });
  await assert.rejects(
    readBoundedPdf(
      new Response(stream, {
        headers: { "Content-Type": "application/pdf", "Content-Length": "8" },
      }),
    ),
    /PDF response invalid/,
  );
  assert.equal(cancelled, true);
});
