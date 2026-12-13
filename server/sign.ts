/**
 * Signing the announcement that travels between the agent and the public page.
 *
 * This demo keeps no database. The announcement the visitor approves is carried to the
 * venue page inside the URL, which raises an obvious objection: if the page simply
 * rendered whatever the URL said, the agent's check could never fail, and a check that
 * cannot fail is theatre.
 *
 * So the payload is signed (HMAC-SHA256), and the venue page renders the banner only when
 * the signature verifies and has not expired. That makes verification genuinely fallible:
 * a tampered, expired or unsigned payload produces a page with no banner, the agent
 * fetches it, does not find its own words, and says so. The demo has a button that does
 * exactly that on purpose.
 *
 * The secret protects nothing valuable. Each person's announcement exists only in their
 * own URL, so the worst anyone can do by forging one is show themselves a banner nobody
 * else will see. Set DEMO_SIGNING_SECRET in production anyway.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Env } from "./budget.js";

export const DEV_SECRET = "tasti-public-demo-not-a-real-secret";
/** An hour is longer than anyone spends in a demo. */
export const MAX_AGE_MS = 60 * 60 * 1000;

export interface Payload {
  readonly text: string;
  /** When it was signed, in milliseconds since the epoch. */
  readonly at: number;
}

export type Verified = { ok: true; payload: Payload } | { ok: false; reason: string };

const b64url = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64url = (s: string) => Buffer.from(s, "base64url").toString("utf8");

export function createSigner({
  secret,
  now = () => Date.now(),
  maxAgeMs = MAX_AGE_MS,
}: {
  secret: string;
  now?: () => number;
  maxAgeMs?: number;
}) {
  const mac = (body: string) => createHmac("sha256", secret).update(body).digest("base64url");

  /** Sign an announcement. The token is `<base64url payload>.<base64url mac>`. */
  function sign({ text }: { text: string }): string {
    const body = b64url(JSON.stringify({ text, at: now() } satisfies Payload));
    return `${body}.${mac(body)}`;
  }

  /** The payload, or the reason it was refused. Never throws, whatever it is given. */
  function verify(token: unknown): Verified {
    if (typeof token !== "string" || !token.includes(".")) return { ok: false, reason: "no token" };
    const [body = "", given = ""] = token.split(".", 2);

    const a = Buffer.from(given);
    const b = Buffer.from(mac(body));
    if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: "signature does not match" };

    let payload: unknown;
    try {
      payload = JSON.parse(unb64url(body));
    } catch {
      return { ok: false, reason: "payload is not readable" };
    }
    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof (payload as Payload).text !== "string" ||
      typeof (payload as Payload).at !== "number"
    ) {
      return { ok: false, reason: "payload is not readable" };
    }
    const p = payload as Payload;
    const age = now() - p.at;
    if (!p.at || age > maxAgeMs || age < -60_000) return { ok: false, reason: "expired" };
    return { ok: true, payload: { text: p.text, at: p.at } };
  }

  /** A token the venue page will refuse: the same payload, with a signature over something else. */
  function breakToken(token: string): string {
    const [body = ""] = String(token).split(".", 2);
    return `${body}.${mac(`${body}x`)}`;
  }

  return { sign, verify, breakToken };
}

export type Signer = ReturnType<typeof createSigner>;

/** The signer the functions use: DEMO_SIGNING_SECRET, or the public fallback locally. */
export const signerFromEnv = (env: Env, now?: () => number): Signer =>
  createSigner({ secret: env.DEMO_SIGNING_SECRET?.trim() || DEV_SECRET, ...(now ? { now } : {}) });
