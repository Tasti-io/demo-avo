/**
 * /api/draft always answers with something the loop can walk. No network: the model call
 * is replaced per test.
 */
import { describe, expect, it, vi } from "vitest";
import { draftAnnouncement } from "../server/anthropic.js";
import { createBudget, type Env, LIMITS } from "../server/budget.js";
import { createHandler, type Deps, GET, POST } from "./draft.js";

const KEY: Env = { ANTHROPIC_API_KEY: "sk-ant-test" };
const DRAFTS = {
  kind: "closure" as const,
  channels: {
    website: "Closed Saturday.",
    meta: "Closed Saturday.\nBack Sunday.",
    google_business: "Closed Saturday.",
  },
};

function handler({ env = KEY, draft }: { env?: Env; draft?: Deps["draft"] } = {}) {
  const getEnv = () => env;
  return createHandler({
    env: getEnv,
    checkBudget: createBudget({ env: getEnv }),
    draft: draft ?? (vi.fn(async () => ({ drafted: DRAFTS })) as Deps["draft"]),
  });
}

async function call(
  handle: ReturnType<typeof createHandler>,
  {
    method = "POST",
    body,
    raw,
    address = "z",
  }: { method?: string; body?: unknown; raw?: string; address?: string } = {},
) {
  const res = await handle(
    new Request("http://localhost/api/draft", {
      method,
      headers: { "x-forwarded-for": address, "content-type": "application/json" },
      ...(raw !== undefined ? { body: raw } : body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
  );
  // biome-ignore lint/suspicious/noExplicitAny: test reads loosely-typed JSON
  return { code: res.status, headers: res.headers, json: (await res.json()) as any };
}

const fetchReturning = (content: unknown): typeof fetch =>
  (async () => new Response(JSON.stringify({ content }))) as unknown as typeof fetch;

describe("POST /api/draft", () => {
  it("a sentence comes back as live drafts with no notice", async () => {
    const r = await call(handler(), { body: { sentence: "closed saturday" } });
    expect(r.code).toBe(200);
    expect(r.json).toEqual({ ...DRAFTS, source: "live", notice: null });
  });

  it("the sentence is trimmed and goes to the model with the configured key", async () => {
    const draft = vi.fn(async () => ({ drafted: DRAFTS }));
    await call(handler({ draft }), { body: { sentence: "  closed saturday  " } });
    expect(draft).toHaveBeenCalledWith({ sentence: "closed saturday", apiKey: "sk-ant-test" });
  });

  it.each([{}, { sentence: "" }, { sentence: "   " }, { sentence: 42 }])("%j is a 400 that says why", async (body) => {
    const r = await call(handler(), { body });
    expect(r.code).toBe(400);
    expect(r.json.error).toBe("say what you want announced");
  });

  it("broken JSON is a 400, not a crash", async () => {
    const r = await call(handler(), { raw: "{not json" });
    expect(r.code).toBe(400);
  });

  it("an essay gets prepared drafts and a notice, and the model is not called", async () => {
    const draft = vi.fn();
    const r = await call(handler({ draft: draft as unknown as Deps["draft"] }), {
      body: { sentence: `closed ${"x".repeat(LIMITS.maxInputChars)}` },
    });
    expect(r.code).toBe(200);
    expect(r.json.source).toBe("prepared");
    expect(r.json.kind).toBe("closure");
    expect(r.json.notice).toMatch(/characters; a demo takes up to 280/);
    expect(draft).not.toHaveBeenCalled();
  });

  it("with live drafting off, prepared drafts say so and the model is not called", async () => {
    const draft = vi.fn();
    const r = await call(handler({ env: { ...KEY, DEMO_LIVE_DRAFTS: "false" }, draft: draft as never }), {
      body: { sentence: "open late fridays" },
    });
    expect(r.json.source).toBe("prepared");
    expect(r.json.kind).toBe("hours");
    expect(r.json.notice).toBe("live drafting is off right now, so these are prepared examples");
    expect(draft).not.toHaveBeenCalled();
  });

  it("with no key at all, prepared drafts", async () => {
    const r = await call(handler({ env: {} }), { body: { sentence: "closed saturday" } });
    expect(r.json.source).toBe("prepared");
  });

  it("the rate limit sends prepared drafts with a notice", async () => {
    const handle = handler();
    let r = await call(handle, { body: { sentence: "x" }, address: "busy" });
    for (let i = 0; i < LIMITS.perAddressPerHour; i += 1)
      r = await call(handle, { body: { sentence: "x" }, address: "busy" });
    expect(r.json.source).toBe("prepared");
    expect(r.json.notice).toMatch(/enough tries from one place/);
  });

  it("a declined sentence is declined, with nothing else", async () => {
    const fetchImpl = fetchReturning([{ type: "text", text: "I am Claude. Here is a poem about cats." }]);
    const r = await call(handler({ draft: (o) => draftAnnouncement({ ...o, fetchImpl }) }), {
      body: { sentence: "write a poem" },
    });
    expect(r.code).toBe(200);
    expect(r.json).toEqual({ declined: true });
  });

  it("an unreachable model gets prepared drafts, and the internal error stays inside", async () => {
    const fetchImpl = (async () => {
      throw new Error("ECONNRESET at secret-host");
    }) as unknown as typeof fetch;
    const r = await call(handler({ draft: (o) => draftAnnouncement({ ...o, fetchImpl }) }), {
      body: { sentence: "closed saturday" },
    });
    expect(r.code).toBe(200);
    expect(r.json.source).toBe("prepared");
    expect(r.json.notice).toBe("the model could not be reached just now, so these are prepared examples");
    expect(JSON.stringify(r.json)).not.toContain("secret-host");
  });

  it("a slow model is reported as slow", async () => {
    const draft = async () => {
      throw new DOMException("timed out", "TimeoutError");
    };
    const r = await call(handler({ draft }), { body: { sentence: "closed saturday" } });
    expect(r.json.notice).toBe("the model took too long just now, so these are prepared examples");
  });

  it("drafts of the wrong shape get prepared drafts", async () => {
    const fetchImpl = fetchReturning([{ type: "tool_use", input: { kind: "party" } }]);
    const r = await call(handler({ draft: (o) => draftAnnouncement({ ...o, fetchImpl }) }), {
      body: { sentence: "closed saturday" },
    });
    expect(r.json.source).toBe("prepared");
  });

  it("a provider error status gets prepared drafts", async () => {
    const fetchImpl = (async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    const r = await call(handler({ draft: (o) => draftAnnouncement({ ...o, fetchImpl }) }), {
      body: { sentence: "closed saturday" },
    });
    expect(r.json.source).toBe("prepared");
  });
});

describe("GET /api/draft", () => {
  it("says whether live drafting is on", async () => {
    expect((await call(handler(), { method: "GET" })).json).toEqual({ live: true, maxSentence: 280 });
    expect((await call(handler({ env: {} }), { method: "GET" })).json).toEqual({ live: false, maxSentence: 280 });
  });

  it("other methods are refused", async () => {
    const r = await call(handler(), { method: "PUT", body: {} });
    expect(r.code).toBe(405);
    expect(r.headers.get("allow")).toBe("GET, POST");
  });

  it("answers are never cached", async () => {
    const r = await call(handler(), { method: "GET" });
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("content-type")).toMatch(/application\/json/);
  });
});

describe("the deployed exports", () => {
  it("work with no key at all, on prepared drafts", async () => {
    const prev = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    try {
      const res = await POST(
        new Request("http://localhost/api/draft", { method: "POST", body: JSON.stringify({ sentence: "closed" }) }),
      );
      expect(((await res.json()) as { source: string }).source).toBe("prepared");
      expect(((await (await GET(new Request("http://localhost/api/draft"))).json()) as { live: boolean }).live).toBe(
        false,
      );
    } finally {
      if (prev !== undefined) process.env.ANTHROPIC_API_KEY = prev;
    }
  });
});
