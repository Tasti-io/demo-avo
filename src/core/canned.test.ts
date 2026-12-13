import { describe, expect, it } from "vitest";
import { GROUP } from "../harbour/group.js";
import { cannedDraft, PREPARED } from "./canned.js";
import { CHANNEL_KEYS, channel } from "./channels.js";

const EM = String.fromCharCode(0x2014);

describe("prepared drafts", () => {
  it("cover every channel with real text", () => {
    const d = cannedDraft("closed saturday for a private event");
    for (const k of CHANNEL_KEYS) expect(d.channels[k].length).toBeGreaterThan(10);
  });

  it("say they are prepared", () => {
    expect(cannedDraft("anything").source).toBe("prepared");
  });

  it("carry the notice they were given, or none", () => {
    expect(cannedDraft("x").notice).toBeNull();
    expect(cannedDraft("x", "live drafting is off").notice).toBe("live drafting is off");
  });

  it.each([
    ["closed saturday for a private event", "closure"],
    ["we are shut monday", "closure"],
    ["open until 9pm on fridays", "hours"],
    ["staying late on thursdays", "hours"],
    ["the blueberry tart is back", "general"],
    ["zzz", "general"],
    ["", "general"],
  ])("%j reads as %s", (sentence, kind) => {
    expect(cannedDraft(sentence).kind).toBe(kind);
  });

  it("an absent sentence still gets a draft", () => {
    expect(cannedDraft(undefined).channels.website.length).toBeGreaterThan(5);
    expect(cannedDraft(null).channels.website.length).toBeGreaterThan(5);
  });

  it("hand back a copy, so a caller cannot edit the stored set", () => {
    const a = cannedDraft("closed");
    (a.channels as Record<string, string>).website = "edited";
    expect(cannedDraft("closed").channels.website).not.toBe("edited");
  });

  describe.each(PREPARED.map((p) => [p.kind, p] as const))("the %s set", (_, p) => {
    it("has no em dashes", () => {
      expect(Object.values(p.channels).join(" ")).not.toContain(EM);
    });
    it("fits each channel", () => {
      for (const k of CHANNEL_KEYS) expect(p.channels[k].length).toBeLessThanOrEqual(channel(k).maxChars);
    });
    it("has no exclamation marks or hashtags", () => {
      expect(Object.values(p.channels).join(" ")).not.toMatch(/[!#]/);
    });
    it("writes three different texts, not one sentence three times", () => {
      expect(new Set(Object.values(p.channels)).size).toBe(3);
    });
    it("names the invented group in the Google record", () => {
      expect(p.channels.google_business).toContain(GROUP.name);
    });
  });
});
