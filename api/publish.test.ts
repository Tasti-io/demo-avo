import { describe, expect, it } from "vitest";
import { createSigner } from "../server/sign.js";
import { createHandler } from "./publish.js";

const signer = createSigner({ secret: "test", now: () => 1_765_000_000_000 });
const handle = createHandler({ signer: () => signer });

async function call(body: unknown, method = "POST") {
  const res = await handle(
    new Request("http://localhost/api/publish", {
      method,
      ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
    }),
  );
  // biome-ignore lint/suspicious/noExplicitAny: test reads loosely-typed JSON
  return { code: res.status, headers: res.headers, json: (await res.json()) as any };
}

describe("POST /api/publish", () => {
  it("signs the approved words and returns the page that should carry them", async () => {
    const r = await call({ text: "Closed Saturday." });
    expect(r.code).toBe(200);
    const v = signer.verify(r.json.token);
    expect(v.ok && v.payload.text).toBe("Closed Saturday.");
    expect(r.json.venuePath).toBe(`/venue?a=${encodeURIComponent(r.json.token)}`);
  });

  it("trims the words it signs", async () => {
    const r = await call({ text: "  Closed Saturday.  " });
    const v = signer.verify(r.json.token);
    expect(v.ok && v.payload.text).toBe("Closed Saturday.");
  });

  it("broken: true returns a token the page will refuse", async () => {
    const r = await call({ text: "Closed Saturday.", broken: true });
    expect(r.code).toBe(200);
    expect(signer.verify(r.json.token)).toEqual({ ok: false, reason: "signature does not match" });
  });

  it.each([{}, { text: "" }, { text: "   " }, { text: 5 }, { text: "x".repeat(281) }, "not json"])(
    "%j is refused with nothing to publish",
    async (body) => {
      const r = await call(body);
      expect(r.code).toBe(400);
      expect(r.json.error).toBe("nothing to publish");
    },
  );

  it("broken must be a boolean", async () => {
    expect((await call({ text: "x", broken: "yes" })).code).toBe(400);
  });

  it("GET is refused", async () => {
    const r = await call(null, "GET");
    expect(r.code).toBe(405);
    expect(r.headers.get("allow")).toBe("POST");
  });
});
