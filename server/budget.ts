/**
 * What an anonymous stranger is allowed to spend.
 *
 * This demo really does call a model, so every visitor costs money and a bored one could
 * cost a lot. Guards, strongest first:
 *
 * 1. A spend limit on the Anthropic workspace the key belongs to. The only true ceiling,
 *    because the provider enforces it and code here cannot bypass it. Everything below
 *    makes reaching it unlikely, not impossible.
 * 2. A kill switch. DEMO_LIVE_DRAFTS=false serves prepared drafts instead, with the swap
 *    visible on the page. It keeps working; it stops paying.
 * 3. Short input and short output: 280 characters in, 700 tokens out.
 * 4. A per-address rate limit and a per-instance daily count.
 *
 * Guard 4 is per running instance: serverless functions share no memory, so a busy moment
 * spreads across several. It stops one person leaning on the button; it is not a global
 * ceiling, and nothing of this shape can be without a shared store. That is why guard 1 exists.
 */
import { MAX_SENTENCE } from "../src/core/channels.js";

export const LIMITS = {
  maxInputChars: MAX_SENTENCE,
  maxOutputTokens: 700,
  perAddressPerHour: 8,
  perInstancePerDay: 300,
} as const;

const HOUR = 3_600_000;
const DAY = 86_400_000;

export type Env = Readonly<Record<string, string | undefined>>;

/** Live drafting needs a key and must not be switched off. */
export function liveDraftsEnabled(env: Env): boolean {
  return env.DEMO_LIVE_DRAFTS !== "false" && Boolean(env.ANTHROPIC_API_KEY?.trim());
}

export type SentenceCheck = { ok: true; sentence: string } | { ok: false; empty: boolean; reason: string };

/** Is this a sentence Avo may draft from? Empty is an error; too long gets prepared drafts. */
export function checkSentence(raw: unknown): SentenceCheck {
  const sentence = typeof raw === "string" ? raw.trim() : "";
  if (!sentence) return { ok: false, empty: true, reason: "say what you want announced" };
  if (sentence.length > LIMITS.maxInputChars) {
    return {
      ok: false,
      empty: false,
      reason: `that is ${sentence.length} characters; a demo takes up to ${LIMITS.maxInputChars}, so these are prepared examples`,
    };
  }
  return { ok: true, sentence };
}

/**
 * The rate limits, as an object with its own memory and clock. One per running function
 * in production; a fresh one per test, with a clock the test owns.
 */
export function createBudget({ now = () => Date.now(), env }: { now?: () => number; env: () => Env }) {
  const seen = new Map<string, { count: number; resetAt: number }>();
  let dayCount = 0;
  let dayStartedAt = now();

  /** Why this caller cannot have live drafts right now, or null when they can. */
  return function checkBudget(address: string): string | null {
    if (!liveDraftsEnabled(env())) return "live drafting is off right now, so these are prepared examples";

    const t = now();
    if (t - dayStartedAt > DAY) {
      dayCount = 0;
      dayStartedAt = t;
    }
    if (dayCount >= LIMITS.perInstancePerDay) {
      return "the demo has hit its budget for today, so these are prepared examples";
    }

    const key = address || "unknown";
    const entry = seen.get(key);
    if (!entry || t > entry.resetAt) {
      seen.set(key, { count: 1, resetAt: t + HOUR });
    } else if (entry.count >= LIMITS.perAddressPerHour) {
      return "that is enough tries from one place for now, so these are prepared examples";
    } else {
      entry.count += 1;
    }

    // Keep the map from growing without bound on a long-lived instance.
    if (seen.size > 5000) for (const [k, v] of seen) if (t > v.resetAt) seen.delete(k);

    dayCount += 1;
    return null;
  };
}

export type CheckBudget = ReturnType<typeof createBudget>;

/** The caller's address, from the first hop Vercel's edge recorded. */
export function callerAddress(headers: Headers): string {
  return (headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
}
