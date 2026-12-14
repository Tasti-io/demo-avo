/**
 * The central claim: verification can fail. A demo whose check always passes proves
 * nothing, so the refusal paths are tested first and hardest.
 */
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createSigner, DEV_SECRET, MAX_AGE_MS, signerFromEnv } from "./sign.js";

const TEXT = "Closed Saturday for a private event. Back Sunday at 8:00.";
const T0 = Date.UTC(2026, 11, 13, 18);

function clock(start = T0) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe("signing", () => {
  const signer = createSigner({ secret: "s3cret", now: () => T0 });
  const good = signer.sign({ text: TEXT });

  it("a signed announcement verifies and returns its words", () => {
    const v = signer.verify(good);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.payload).toEqual({ text: TEXT, at: T0 });
  });

  it("a token is two base64url parts", () => {
    expect(good).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  });

  it("a corrupted signature does not", () => {
    expect(signer.verify(signer.breakToken(good))).toEqual({ ok: false, reason: "signature does not match" });
  });

  it("breakToken keeps the payload and changes only the signature", () => {
    const broken = signer.breakToken(good);
    expect(broken.split(".")[0]).toBe(good.split(".")[0]);
    expect(broken.split(".")[1]).not.toBe(good.split(".")[1]);
  });

  it("a tampered payload does not", () => {
    // {"text":"free beer"} with the good token's signature.
    expect(signer.verify(`eyJ0ZXh0IjoiZnJlZSBiZWVyIn0.${good.split(".")[1]}`).ok).toBe(false);
  });

  it.each([undefined, null, 42, {}, "", "no-dot", ".", "a.", ".b", "a.b.c", "💥.💥"])(
    "%j does not, and nothing throws",
    (token) => {
      expect(() => signer.verify(token)).not.toThrow();
      expect(signer.verify(token).ok).toBe(false);
    },
  );

  it("a token signed with another secret does not", () => {
    const other = createSigner({ secret: "other", now: () => T0 });
    expect(signer.verify(other.sign({ text: TEXT })).ok).toBe(false);
  });

  it.each([{ words: TEXT }, { text: 5, at: T0 }, { text: TEXT }, ["text"], "text", null])(
    "a correctly signed payload of the wrong shape (%j) is refused as unreadable",
    (payload) => {
      const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
      const mac = createHmac("sha256", "s3cret").update(body).digest("base64url");
      expect(signer.verify(`${body}.${mac}`)).toEqual({ ok: false, reason: "payload is not readable" });
    },
  );

  it("a correctly signed body that is not JSON is refused as unreadable", () => {
    const body = Buffer.from("not json").toString("base64url");
    const mac = createHmac("sha256", "s3cret").update(body).digest("base64url");
    expect(signer.verify(`${body}.${mac}`)).toEqual({ ok: false, reason: "payload is not readable" });
  });

  it("survives every awkward character in the words", () => {
    for (const text of ["Fish & chips", "We're open 'til 9", "<b>", "Café 🥐", "a.b.c", ""]) {
      const v = signer.verify(signer.sign({ text }));
      expect(v.ok && v.payload.text).toBe(text);
    }
  });
});

describe("expiry", () => {
  it("an hour old still verifies; a minute more does not", () => {
    const c = clock();
    const signer = createSigner({ secret: "s", now: c.now });
    const token = signer.sign({ text: TEXT });
    c.advance(MAX_AGE_MS);
    expect(signer.verify(token).ok).toBe(true);
    c.advance(60_000);
    expect(signer.verify(token)).toEqual({ ok: false, reason: "expired" });
  });

  it("a token from the future is refused", () => {
    const c = clock();
    const signer = createSigner({ secret: "s", now: c.now });
    c.advance(10 * 60_000);
    const token = signer.sign({ text: TEXT });
    c.advance(-10 * 60_000);
    expect(signer.verify(token)).toEqual({ ok: false, reason: "expired" });
  });

  it("the window is configurable", () => {
    const c = clock();
    const signer = createSigner({ secret: "s", now: c.now, maxAgeMs: 1000 });
    const token = signer.sign({ text: TEXT });
    c.advance(1001);
    expect(signer.verify(token).ok).toBe(false);
  });
});

describe("signerFromEnv", () => {
  it("uses DEMO_SIGNING_SECRET when it is set", () => {
    const a = signerFromEnv({ DEMO_SIGNING_SECRET: "prod-secret" }, () => T0);
    const b = createSigner({ secret: "prod-secret", now: () => T0 });
    expect(b.verify(a.sign({ text: TEXT })).ok).toBe(true);
  });

  it("falls back to the public development secret when it is empty or blank", () => {
    for (const env of [{}, { DEMO_SIGNING_SECRET: "" }, { DEMO_SIGNING_SECRET: "  " }]) {
      const a = signerFromEnv(env, () => T0);
      const dev = createSigner({ secret: DEV_SECRET, now: () => T0 });
      expect(dev.verify(a.sign({ text: TEXT })).ok).toBe(true);
    }
  });

  it("a production token does not verify against the development secret", () => {
    const prod = signerFromEnv({ DEMO_SIGNING_SECRET: "prod-secret" }, () => T0);
    const dev = signerFromEnv({}, () => T0);
    expect(dev.verify(prod.sign({ text: TEXT })).ok).toBe(false);
  });
});
