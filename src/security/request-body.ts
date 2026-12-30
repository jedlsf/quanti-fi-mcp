/** Raised when a request exceeds the configured byte budget. */
export class RequestBodyTooLargeError extends Error {
  /** Creates the fixed, non-sensitive error used for oversized request bodies. */
  /** Creates the fixed, non-sensitive error used for malformed JSON request bodies. */
  public constructor() {
    super("The request body exceeds the configured size limit.");
    this.name = "RequestBodyTooLargeError";
  }
}

/** Raised when the request body is not valid JSON or has an invalid length header. */
export class InvalidJsonRequestError extends Error {
  public constructor() {
    super("The request body is not valid JSON.");
    this.name = "InvalidJsonRequestError";
  }
}

/**
 * Read and parse a JSON request body while enforcing a byte limit before JSON parsing.
 * The source is an async iterable so chunked requests receive the same bound as fixed-length requests.
 * @param chunks Incoming byte/string chunks.
 * @param maxBytes Maximum permitted request-body size in bytes.
 * @param contentLength Optional Content-Length header value.
 * @returns Parsed JSON data or undefined when the request body is empty.
 * @throws RangeError When maxBytes is not a positive safe integer.
 * @throws RequestBodyTooLargeError When the declared or observed size exceeds maxBytes.
 * @throws InvalidJsonRequestError When the length header or JSON body is invalid.
 */
export async function readJsonRequestBody(
  chunks: AsyncIterable<Uint8Array | string>,
  maxBytes: number,
  contentLength?: string,
): Promise<unknown | undefined> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError("maxBytes must be a positive safe integer.");
  }

  if (contentLength !== undefined) {
    if (!/^\d+$/.test(contentLength)) {
      throw new InvalidJsonRequestError();
    }
    const declaredLength = Number(contentLength);
    if (!Number.isSafeInteger(declaredLength)) {
      throw new InvalidJsonRequestError();
    }
    if (declaredLength > maxBytes) {
      throw new RequestBodyTooLargeError();
    }
  }

  const buffers: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of chunks) {
    const buffer = Buffer.from(chunk);
    totalBytes += buffer.byteLength;
    if (totalBytes > maxBytes) {
      throw new RequestBodyTooLargeError();
    }
    buffers.push(buffer);
  }

  if (totalBytes === 0) return undefined;

  try {
    return JSON.parse(Buffer.concat(buffers, totalBytes).toString("utf8")) as unknown;
  } catch {
    throw new InvalidJsonRequestError();
  }
}
