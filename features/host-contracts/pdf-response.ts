const MAX_PDF_BYTES = 10 * 1024 * 1024;
export async function readBoundedPdf(response: Response): Promise<Uint8Array> {
  const invalid = () => new Error("PDF response invalid");
  const length = response.headers.get("content-length");
  if (
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/pdf" ||
    (length !== null &&
      (!/^\d+$/.test(length) || Number(length) > MAX_PDF_BYTES)) ||
    !response.body
  ) {
    await response.body?.cancel();
    throw invalid();
  }
  const reader = response.body.getReader();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let expired = false;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        expired = true;
        void reader.cancel();
        reject(invalid());
      }, 15000);
    });
    while (true) {
      const chunk = await Promise.race([reader.read(), deadline]);
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > MAX_PDF_BYTES) throw invalid();
      chunks.push(chunk.value);
    }
    if (expired || size < 8) throw invalid();
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-")
      throw invalid();
    return bytes;
  } finally {
    if (timer) clearTimeout(timer);
    await reader.cancel();
    reader.releaseLock();
  }
}
