import { describe, expect, it } from "vitest";
import {
  InvalidJsonRequestError,
  readJsonRequestBody,
  RequestBodyTooLargeError,
} from "../../../src/security/request-body.js";

async function* chunks(...values: string[]): AsyncGenerator<Uint8Array> {
  for (const value of values) yield Buffer.from(value);
}

describe("readJsonRequestBody", () => {
  it("parses JSON split across multiple chunks", async () => {
    await expect(readJsonRequestBody(chunks('{"value":', '"safe"}'), 128))
      .resolves.toEqual({ value: "safe" });
  });

  it("returns undefined for an empty body", async () => {
    await expect(readJsonRequestBody(chunks(), 128)).resolves.toBeUndefined();
  });

  it("rejects a declared content length above the limit before reading", async () => {
    await expect(readJsonRequestBody(chunks(), 4, "5")).rejects.toBeInstanceOf(RequestBodyTooLargeError);
  });

  it("rejects a chunked body that crosses the byte limit", async () => {
    await expect(readJsonRequestBody(chunks('"123"', '"456"'), 8))
      .rejects.toBeInstanceOf(RequestBodyTooLargeError);
  });

  it("rejects malformed JSON without returning the parser detail", async () => {
    await expect(readJsonRequestBody(chunks("{invalid}"), 128))
      .rejects.toBeInstanceOf(InvalidJsonRequestError);
  });

  it("rejects an invalid content-length header", async () => {
    await expect(readJsonRequestBody(chunks(), 128, "-1"))
      .rejects.toBeInstanceOf(InvalidJsonRequestError);
  });
});
