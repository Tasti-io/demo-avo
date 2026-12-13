/**
 * The verifier, end to end in-process: publish signs, the venue function renders, and the
 * verifier "fetches" the page through an injected fetch that calls the venue function.
 * The same round trip as production, with no network.
 */
import { describe, expect, it, vi } from "vitest";
import { createSigner } from "../server/sign.js";
import type { Report } from "../src/core/types.js";
import { createHandler as createPublish } from "./publish.js";
import { createHandler as createVenue } from "./venue.js";
import { createHandler, type Deps } from "./verify.js";

const TEXT = "Closed Saturday for a private event. Back Sunday at 8:00.";
const NOW = new Date("2026-12-13T18:00:00.000Z");
const signer = createSigner({ secret: "test", now: () => NOW.getTime() });
const venue = createVenue({ signer: () => signer });
const publish = createPublish({ signer: () => signer });

/** A fetch that serves /venue from the venue function, like the deployed site would. */
const throughVenue = vi.fn(async (input: string | URL | Request) => venue(new Request(String(input))));

function verifier(over: Partial<Deps> = {}) {
  return createHandler({
    env: () => ({}),
    signer: () => signer,
    fetchImpl: throughVenue as unknown as typeof fetch,
    now: () => NOW,
    ...over,
  });
}

async function published(text: string, broken = false) {
  const res = await publish(
    new Request("http://localhost/api/publish", { method: "POST", body: JSON.stringify({ text, broken }) }),
  );
  return ((await res.json()) as { token: string }).token;
}

async function verify(
  body: unknown,
  { handle = verifier(), host = "localhost:4173", headers = {} as Record<string, string> } = {},
) {
  const res = await handle(
    new Request(`http://${host}/api/verify`, {
      method: "POST",
      headers: { host, ...headers },
      body: JSON.stringify(body),
    }),
  );
  return { code: res.status, report: (await res.json()) as Report & { error?: string } };
}

describe("the check", () => {
  it("a good publish is verified on the page, at the time it looked", async () => {
    const token = await published(TEXT);
    const { code, report } = await verify({ token, text: TEXT });
    expect(code).toBe(200);
    expect(report.results[0]).toMatchObject({ key: "website", state: "verified", live: true });
    expect(report.results[0]?.note).toBe("fetched the page and found the exact words");
    expect(report.at).toBe(NOW.toISOString());
    expect(report.checkedUrl).toBe("http://localhost:4173/venue");
  });

  it("a broken handoff is caught: the page was fetched and the words are not on it", async () => {
    const token = await published(TEXT, true);
    const { report } = await verify({ token, text: TEXT });
    expect(report.results[0]?.state).toBe("not found");
    expect(report.results[0]?.note).toBe("fetched the page and the words are not on it (signature does not match)");
  });

  it("words the owner did not approve are not found, even with a valid token", async () => {
    const token = await published(TEXT);
    const { report } = await verify({ token, text: "Free beer all weekend" });
    expect(report.results[0]?.state).toBe("not found");
  });

  it("words that appear elsewhere on the page do not count", async () => {
    const token = await published(TEXT, true);
    const { report } = await verify({ token, text: "Harbour & Co" });
    expect(report.results[0]?.state).toBe("not found");
  });

  it("the other two channels are queued, never sent", async () => {
    const token = await published(TEXT);
    const { report } = await verify({ token, text: TEXT });
    expect(report.results.slice(1).map((r) => r.state)).toEqual(["queued", "queued"]);
    expect(report.results.slice(1).every((r) => r.note.includes("nothing was sent"))).toBe(true);
  });

  it("it really fetches the page, with the token, as a named visitor", async () => {
    throughVenue.mockClear();
    const token = await published(TEXT);
    await verify({ token, text: TEXT });
    expect(throughVenue).toHaveBeenCalledTimes(1);
    const [url, init] = throughVenue.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`http://localhost:4173/venue?a=${encodeURIComponent(token)}`);
    expect((init.headers as Record<string, string>)["user-agent"]).toBe("tasti-avo-demo-verifier");
  });

  it("follows the forwarded scheme and host, as on Vercel", async () => {
    const f = vi.fn(async () => new Response("<html></html>"));
    const token = await published(TEXT);
    await verify(
      { token, text: TEXT },
      {
        handle: verifier({ fetchImpl: f as unknown as typeof fetch }),
        host: "internal:3000",
        headers: { "x-forwarded-host": "avo.tasti.io", "x-forwarded-proto": "https" },
      },
    );
    expect(String((f.mock.calls[0] as unknown[])[0])).toMatch(/^https:\/\/avo\.tasti\.io\/venue\?a=/);
  });

  it("presents the platform's protection bypass when there is one, and only then", async () => {
    const f = vi.fn(async () => new Response("<html></html>"));
    const token = await published(TEXT);
    await verify(
      { token, text: TEXT },
      {
        handle: verifier({
          fetchImpl: f as unknown as typeof fetch,
          env: () => ({ VERCEL_AUTOMATION_BYPASS_SECRET: "bypass-123" }),
        }),
      },
    );
    await verify({ token, text: TEXT }, { handle: verifier({ fetchImpl: f as unknown as typeof fetch }) });
    const headers = f.mock.calls.map((c) => ((c as unknown[])[1] as RequestInit).headers as Record<string, string>);
    expect(headers[0]?.["x-vercel-protection-bypass"]).toBe("bypass-123");
    expect(headers[1]).not.toHaveProperty("x-vercel-protection-bypass");
  });
});

describe("when the page cannot be read", () => {
  it("an error status is reported, not verified", async () => {
    const f = (async () => new Response("nope", { status: 401 })) as unknown as typeof fetch;
    const { report } = await verify({ token: "a.b", text: TEXT }, { handle: verifier({ fetchImpl: f }) });
    expect(report.results[0]).toMatchObject({ state: "not found", note: "the page answered 401" });
  });

  it("a redirect is not followed and not verified", async () => {
    const f = (async () =>
      new Response(null, { status: 302, headers: { location: "https://evil.example" } })) as unknown as typeof fetch;
    const { report } = await verify({ token: "a.b", text: TEXT }, { handle: verifier({ fetchImpl: f }) });
    expect(report.results[0]?.state).toBe("not found");
  });

  it("a network failure is reported in plain words, without internals", async () => {
    const f = (async () => {
      throw new Error("getaddrinfo ENOTFOUND secret-internal-host");
    }) as unknown as typeof fetch;
    const { report } = await verify({ token: "a.b", text: TEXT }, { handle: verifier({ fetchImpl: f }) });
    expect(report.results[0]?.note).toBe("could not reach the page (network error)");
    expect(JSON.stringify(report)).not.toContain("secret-internal-host");
  });

  it("a slow page is reported as slow", async () => {
    const f = (async () => {
      throw new DOMException("timed out", "TimeoutError");
    }) as unknown as typeof fetch;
    const { report } = await verify({ token: "a.b", text: TEXT }, { handle: verifier({ fetchImpl: f }) });
    expect(report.results[0]?.note).toBe("could not reach the page (it took too long to answer)");
  });

  it.each(["example.com", "169.254.169.254", "evil.tasti.io", "avo.tasti.io.evil.com"])(
    "a request claiming to be %s is not turned into a fetch",
    async (host) => {
      const f = vi.fn();
      const { report } = await verify(
        { token: "a.b", text: TEXT },
        { handle: verifier({ fetchImpl: f as unknown as typeof fetch }), headers: { "x-forwarded-host": host } },
      );
      expect(f).not.toHaveBeenCalled();
      expect(report.results[0]).toMatchObject({
        state: "not found",
        note: "that address is not this demo's own page, so it was not fetched",
      });
    },
  );
});

describe("the request", () => {
  it.each([{}, { token: "a.b" }, { text: TEXT }, { token: "a.b", text: "" }, { token: 5, text: TEXT }])(
    "%j is a 400",
    async (body) => {
      expect((await verify(body)).code).toBe(400);
    },
  );

  it("GET is refused", async () => {
    const res = await verifier()(new Request("http://localhost/api/verify"));
    expect(res.status).toBe(405);
  });
});
