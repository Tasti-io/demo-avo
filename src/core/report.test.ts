import { describe, expect, it } from "vitest";
import { allVerified, buildReport, QUEUED_NOTE, type Sighting, websiteNote } from "./report.js";

const base = { checkedUrl: "http://localhost/venue", at: "2026-12-13T18:00:00.000Z" };

describe("the report", () => {
  it("verified only when the page was fetched and the words were on it", () => {
    const r = buildReport({ ...base, sighting: { kind: "fetched", found: true, signatureProblem: null } });
    expect(r.results[0]).toMatchObject({ key: "website", state: "verified", live: true });
    expect(allVerified(r)).toBe(true);
  });

  it.each<[string, Sighting]>([
    ["words missing", { kind: "fetched", found: false, signatureProblem: "signature does not match" }],
    ["error status", { kind: "status", status: 500 }],
    ["unreachable", { kind: "unreachable", why: "network error" }],
    ["refused host", { kind: "refused" }],
  ])("%s is not found, never verified", (_, sighting) => {
    const r = buildReport({ ...base, sighting });
    expect(r.results[0]?.state).toBe("not found");
    expect(allVerified(r)).toBe(false);
  });

  it("the two unconnected channels are queued and say nothing was sent, whatever happened to the website", () => {
    for (const found of [true, false]) {
      const r = buildReport({ ...base, sighting: { kind: "fetched", found, signatureProblem: null } });
      expect(r.results.slice(1)).toEqual([
        { key: "meta", channel: "Instagram and Facebook", state: "queued", live: false, note: QUEUED_NOTE },
        { key: "google_business", channel: "Google Business", state: "queued", live: false, note: QUEUED_NOTE },
      ]);
    }
  });

  it("never says sent", () => {
    const r = buildReport({ ...base, sighting: { kind: "fetched", found: true, signatureProblem: null } });
    expect(JSON.stringify(r)).not.toMatch(/"state":"sent"/);
    expect(QUEUED_NOTE).toContain("nothing was sent");
  });

  it("carries the time it looked and the address without the token", () => {
    const r = buildReport({ ...base, sighting: { kind: "refused" } });
    expect(r.at).toBe(base.at);
    expect(r.checkedUrl).toBe(base.checkedUrl);
  });
});

describe("the website note", () => {
  it.each<[Sighting, string]>([
    [{ kind: "fetched", found: true, signatureProblem: null }, "fetched the page and found the exact words"],
    [{ kind: "fetched", found: false, signatureProblem: null }, "fetched the page and the words are not on it"],
    [
      { kind: "fetched", found: false, signatureProblem: "expired" },
      "fetched the page and the words are not on it (expired)",
    ],
    [{ kind: "status", status: 401 }, "the page answered 401"],
    [{ kind: "unreachable", why: "network error" }, "could not reach the page (network error)"],
    [{ kind: "refused" }, "that address is not this demo's own page, so it was not fetched"],
  ])("%j", (s, note) => {
    expect(websiteNote(s)).toBe(note);
  });
});
