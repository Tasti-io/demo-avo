import { describe, expect, it } from "vitest";
import { CHANNEL_KEYS, CHANNELS, channel, fitToChannel, MAX_SENTENCE } from "./channels.js";

describe("channels", () => {
  it("are the three the demo promises, in order", () => {
    expect(CHANNEL_KEYS).toEqual(["website", "meta", "google_business"]);
  });

  it("only the website is connected in this demo", () => {
    expect(CHANNELS.filter((c) => c.connected).map((c) => c.key)).toEqual(["website"]);
  });

  it("the banner is short", () => {
    expect(channel("website").maxChars).toBe(90);
  });

  it("a sentence is 280 characters", () => {
    expect(MAX_SENTENCE).toBe(280);
  });

  it("an unknown key throws instead of guessing", () => {
    expect(() => channel("tiktok" as never)).toThrow(/unknown channel/);
  });
});

describe("fitToChannel", () => {
  it("leaves a draft that fits alone, apart from surrounding space", () => {
    expect(fitToChannel("website", "  Closed Saturday.  ")).toBe("Closed Saturday.");
  });

  it("cuts a long banner on a word boundary", () => {
    const long =
      "Closed Saturday for a private event, back Sunday at eight with the full menu and the bakery open early";
    const out = fitToChannel("website", long);
    expect(out.length).toBeLessThanOrEqual(90);
    expect(long.startsWith(out)).toBe(true);
    expect(long[out.length]).toBe(" ");
  });

  it("cuts mid-word only when there is no sensible boundary", () => {
    const out = fitToChannel("website", "x".repeat(200));
    expect(out).toBe("x".repeat(90));
  });

  it.each(CHANNEL_KEYS.flatMap((k) => [10, 89, 90, 91, 150, 399, 400, 401, 900].map((n) => [k, n] as const)))(
    "%s at %i characters never exceeds its limit",
    (k, n) => {
      const words = Array.from({ length: n }, (_, i) => (i % 7 === 6 ? " " : "a")).join("");
      expect(fitToChannel(k, words).length).toBeLessThanOrEqual(channel(k).maxChars);
    },
  );
});
