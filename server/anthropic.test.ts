/**
 * The model call, with the network replaced. No test here, or anywhere in this repo,
 * reaches the real API.
 */
import { describe, expect, it, vi } from "vitest";
import { cleanKey, draftAnnouncement, MODEL, readAnswer, SYSTEM, TOOL } from "./anthropic.js";
import { LIMITS } from "./budget.js";

const KEY = `sk-ant-api03-${"a".repeat(80)}`;
const ZWSP = String.fromCharCode(0x200b);
const NBSP = String.fromCharCode(0xa0);
const BOM = String.fromCharCode(0xfeff);
const DRAFTS = {
  kind: "closure",
  website: "Closed Saturday for a private event.",
  meta: "We are closed this Saturday.\nBack Sunday.",
  google_business: "Harbour & Co is closed on Saturday. Normal hours resume Sunday.",
};

const replying = (content: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify({ content, usage: {} }), { status })) as unknown as typeof fetch & {
    mock: { calls: [string, RequestInit][] };
  };

describe("the API key, as pasted by a human", () => {
  it("a clean key is left alone", () => expect(cleanKey(KEY)).toBe(KEY));
  it("an invisible passenger is removed", () => expect(cleanKey(`${KEY}${ZWSP}${NBSP}`)).toBe(KEY));
  it("surrounding whitespace is removed", () => expect(cleanKey(` ${KEY}\n`)).toBe(KEY));
  it("a byte order mark is removed", () => expect(cleanKey(`${BOM}${KEY}`)).toBe(KEY));
  it("something that is not a key is refused", () => expect(cleanKey("hello")).toBeNull());
  it("an absent key is refused", () => {
    expect(cleanKey(undefined)).toBeNull();
    expect(cleanKey(null)).toBeNull();
    expect(cleanKey("")).toBeNull();
  });
});

describe("reading the reply", () => {
  it("a tool call is drafts", () => {
    const a = readAnswer({ content: [{ type: "tool_use", input: DRAFTS }] });
    expect(a.declined).toBeUndefined();
    if (!a.declined) {
      expect(a.drafted.kind).toBe("closure");
      expect(a.drafted.channels.website).toBe(DRAFTS.website);
    }
  });

  it("a reply in prose is declined, and the prose is not passed through", () => {
    const a = readAnswer({ content: [{ type: "text", text: "I am Claude. Here is a poem about cats." }] });
    expect(a).toEqual({ declined: true });
    expect(JSON.stringify(a)).not.toContain("poem");
  });

  it.each([null, undefined, {}, { content: null }, { content: [] }])("%j is declined", (body) => {
    expect(readAnswer(body)).toEqual({ declined: true });
  });

  it.each([
    { ...DRAFTS, kind: "party" },
    { ...DRAFTS, website: "" },
    { ...DRAFTS, meta: 5 },
    { kind: "closure", website: "x" },
    "drafts",
    null,
  ])("a tool call of the wrong shape (%j) is an error, not a draft", (input) => {
    expect(() => readAnswer({ content: [{ type: "tool_use", input }] })).toThrow(/shape this demo does not accept/);
  });

  it("the error never echoes the model's words", () => {
    try {
      readAnswer({ content: [{ type: "tool_use", input: { ...DRAFTS, kind: "SECRET PROMPT TEXT" } }] });
    } catch (err) {
      expect(String(err)).not.toContain("SECRET");
    }
  });

  it("a banner that runs long is fitted to the channel", () => {
    const a = readAnswer({
      content: [{ type: "tool_use", input: { ...DRAFTS, website: `${"Closed Saturday ".repeat(10)}end` } }],
    });
    if (!a.declined) expect(a.drafted.channels.website.length).toBeLessThanOrEqual(90);
  });
});

describe("the request", () => {
  it("sends one request with the tool, the system prompt and the owner's sentence", async () => {
    const f = replying([{ type: "tool_use", input: DRAFTS }]);
    await draftAnnouncement({ sentence: "closed saturday", apiKey: KEY, fetchImpl: f });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] ?? [];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    const headers = init?.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe(KEY);
    expect(headers["anthropic-version"]).toBe("2023-06-01");
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe(MODEL);
    expect(body.max_tokens).toBe(LIMITS.maxOutputTokens);
    expect(body.tools).toEqual([TOOL]);
    expect(body.tool_choice).toEqual({ type: "auto" });
    expect(body.system).toBe(SYSTEM);
    expect(body.messages).toEqual([{ role: "user", content: "The owner says: closed saturday" }]);
    expect(body).not.toHaveProperty("temperature");
  });

  it("the key is cleaned before it becomes a header", async () => {
    const f = replying([{ type: "tool_use", input: DRAFTS }]);
    await draftAnnouncement({ sentence: "x", apiKey: `${KEY}${ZWSP}`, fetchImpl: f });
    const headers = f.mock.calls[0]?.[1]?.headers as Record<string, string> | undefined;
    expect(headers?.["x-api-key"]).toBe(KEY);
  });

  it("no usable key means no request at all", async () => {
    const f = replying([]);
    await expect(draftAnnouncement({ sentence: "x", apiKey: "nope", fetchImpl: f })).rejects.toThrow(/API key/);
    expect(f).not.toHaveBeenCalled();
  });

  it("a provider error is an error with the status, not the provider's text", async () => {
    const f = vi.fn(
      async () => new Response("overloaded: internal detail", { status: 529 }),
    ) as unknown as typeof fetch;
    await expect(draftAnnouncement({ sentence: "x", apiKey: KEY, fetchImpl: f })).rejects.toThrow(
      "the model service answered 529",
    );
  });

  it("a refusal comes back as declined, not as an error", async () => {
    const f = replying([{ type: "text", text: "Here is a poem" }]);
    await expect(draftAnnouncement({ sentence: "write a poem", apiKey: KEY, fetchImpl: f })).resolves.toEqual({
      declined: true,
    });
  });

  it("the request carries a timeout", async () => {
    const f = replying([{ type: "tool_use", input: DRAFTS }]);
    await draftAnnouncement({ sentence: "x", apiKey: KEY, fetchImpl: f, timeoutMs: 1234 });
    expect(f.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("the prompt", () => {
  it("forbids inventing what the owner did not say", () => {
    expect(SYSTEM).toMatch(/Never invent a reason, a date, a discount/);
  });
  it("asks for the tool, not prose", () => {
    expect(SYSTEM).toMatch(/Always answer by calling the write_drafts tool/);
  });
  it("forbids em dashes in the drafts and contains none itself", () => {
    expect(SYSTEM).toMatch(/no em dashes/);
    expect(SYSTEM).not.toContain(String.fromCharCode(0x2014));
  });
  it("carries the invented venue's hours", () => {
    expect(SYSTEM).toContain("Friday 7:00 to 21:00");
  });
  it("the tool requires all three channels", () => {
    expect(TOOL.input_schema.required).toEqual(["kind", "website", "meta", "google_business"]);
  });
});
