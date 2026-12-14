import { describe, expect, it } from "vitest";
import { createSigner } from "../server/sign.js";
import { pageShows } from "../src/core/html.js";
import { createHandler } from "./venue.js";

const TEXT = "Closed Saturday for a private event. Back Sunday at 8:00.";
let t = Date.UTC(2026, 11, 13, 18);
const signer = createSigner({ secret: "test", now: () => t });
const handle = createHandler({ signer: () => signer });

async function page(token?: string, method = "GET") {
  const q = token === undefined ? "" : `?a=${encodeURIComponent(token)}`;
  const res = handle(new Request(`http://localhost/venue${q}`, { method }));
  return { code: res.status, headers: res.headers, html: await res.text() };
}

describe("GET /venue", () => {
  it("renders the banner for a valid announcement", async () => {
    const r = await page(signer.sign({ text: TEXT }));
    expect(r.code).toBe(200);
    expect(pageShows(r.html, TEXT)).toBe(true);
  });

  it("refuses a corrupted one", async () => {
    const r = await page(signer.breakToken(signer.sign({ text: TEXT })));
    expect(pageShows(r.html, TEXT)).toBe(false);
    expect(r.html).not.toContain("data-announcement");
  });

  it("refuses an expired one", async () => {
    const token = signer.sign({ text: TEXT });
    t += 61 * 60_000;
    const r = await page(token);
    t -= 61 * 60_000;
    expect(pageShows(r.html, TEXT)).toBe(false);
  });

  it("renders without any announcement at all", async () => {
    const r = await page();
    expect(r.code).toBe(200);
    expect(r.html).toContain("Harbour &amp; Co");
  });

  it("escapes anything injected into the banner", async () => {
    const r = await page(signer.sign({ text: "<script>x</script>" }));
    expect(r.html).not.toContain("<script>x</script>");
    expect(pageShows(r.html, "<script>x</script>")).toBe(true);
  });

  it("is HTML and never cached", async () => {
    const r = await page();
    expect(r.headers.get("content-type")).toMatch(/text\/html/);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });

  it("POST is refused", async () => {
    expect((await page(undefined, "POST")).code).toBe(405);
  });
});
