import { describe, expect, it } from "vitest";
import { callerAddress, checkSentence, createBudget, type Env, LIMITS, liveDraftsEnabled } from "./budget.js";

const KEY: Env = { ANTHROPIC_API_KEY: "sk-ant-test" };

function budget(env: Env = KEY, start = 0) {
  let t = start;
  const check = createBudget({ now: () => t, env: () => env });
  return { check, advance: (ms: number) => (t += ms) };
}

describe("the sentence", () => {
  it.each(["", "   ", "\n\t", undefined, null, 42, {}])("%j is refused as empty", (raw) => {
    const r = checkSentence(raw);
    expect(r).toEqual({ ok: false, empty: true, reason: "say what you want announced" });
  });

  it("a sentence is allowed, trimmed", () => {
    expect(checkSentence("  closed saturday  ")).toEqual({ ok: true, sentence: "closed saturday" });
  });

  it("exactly the limit is allowed", () => {
    expect(checkSentence("x".repeat(LIMITS.maxInputChars)).ok).toBe(true);
  });

  it("an essay is refused, with its length, and gets prepared drafts", () => {
    const r = checkSentence("x".repeat(LIMITS.maxInputChars + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.empty).toBe(false);
      expect(r.reason).toBe("that is 281 characters; a demo takes up to 280, so these are prepared examples");
    }
  });
});

describe("live drafting", () => {
  it.each<[Env, boolean]>([
    [KEY, true],
    [{ ...KEY, DEMO_LIVE_DRAFTS: "true" }, true],
    [{ ...KEY, DEMO_LIVE_DRAFTS: "false" }, false],
    [{}, false],
    [{ ANTHROPIC_API_KEY: "  " }, false],
    [{ DEMO_LIVE_DRAFTS: "true" }, false],
  ])("%j is %s", (env, on) => {
    expect(liveDraftsEnabled(env)).toBe(on);
  });
});

describe("spending guards", () => {
  it("a first request is allowed", () => {
    expect(budget().check("a")).toBeNull();
  });

  it("the kill switch stops live drafting", () => {
    expect(budget({ ...KEY, DEMO_LIVE_DRAFTS: "false" }).check("a")).toMatch(/off right now/);
  });

  it("no key, no live drafting", () => {
    expect(budget({}).check("a")).toMatch(/off right now/);
  });

  it("one address cannot keep going forever", () => {
    const { check } = budget();
    for (let i = 0; i < LIMITS.perAddressPerHour; i += 1) expect(check("c")).toBeNull();
    expect(check("c")).toMatch(/enough tries from one place/);
  });

  it("a different address is unaffected", () => {
    const { check } = budget();
    for (let i = 0; i < LIMITS.perAddressPerHour + 2; i += 1) check("c");
    expect(check("d")).toBeNull();
  });

  it("the hour resets", () => {
    const { check, advance } = budget();
    for (let i = 0; i <= LIMITS.perAddressPerHour; i += 1) check("c");
    expect(check("c")).not.toBeNull();
    advance(3_600_001);
    expect(check("c")).toBeNull();
  });

  it("the day has a ceiling per instance, and resets after a day", () => {
    const { check, advance } = budget();
    for (let i = 0; i < LIMITS.perInstancePerDay; i += 1) expect(check(`addr-${i}`)).toBeNull();
    expect(check("fresh")).toMatch(/budget for today/);
    advance(86_400_001);
    expect(check("fresh")).toBeNull();
  });

  it("a refused request does not use up the day", () => {
    const { check } = budget();
    for (let i = 0; i < 50; i += 1) check("same");
    let allowed = 0;
    for (let i = 0; i < LIMITS.perInstancePerDay; i += 1) if (check(`n-${i}`) === null) allowed += 1;
    expect(allowed).toBe(LIMITS.perInstancePerDay - LIMITS.perAddressPerHour);
  });

  it("an empty address is counted as one shared address", () => {
    const { check } = budget();
    for (let i = 0; i < LIMITS.perAddressPerHour; i += 1) check("");
    expect(check("")).not.toBeNull();
  });

  it("every refusal says these are prepared examples", () => {
    const off = budget({}).check("a") ?? "";
    expect(off).toMatch(/prepared examples$/);
  });
});

describe("callerAddress", () => {
  it.each([
    ["1.2.3.4", "1.2.3.4"],
    ["1.2.3.4, 10.0.0.1", "1.2.3.4"],
    [" 5.6.7.8 ,x", "5.6.7.8"],
    ["", "unknown"],
  ])("%j is %s", (fwd, out) => {
    expect(callerAddress(new Headers({ "x-forwarded-for": fwd }))).toBe(out);
  });

  it("no header at all is unknown", () => {
    expect(callerAddress(new Headers())).toBe("unknown");
  });
});
