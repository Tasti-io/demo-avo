/**
 * What each channel's chip says at each point in the loop. Derived, never stored: the
 * chip is a function of where the loop is and what the report said, so it cannot drift
 * from either.
 */
import type { ChannelKey, ChannelResult, Report } from "../core/types.js";

export type Status =
  "drafted" | "discarded" | "publishing" | "published" | "checking" | "verified" | "failed" | "queued";

export type Step = "drafted" | "discarded" | "publishing" | "verifying" | "reported";

/**
 * The chip for one channel.
 *
 * `revealed` is how many report rows the page has walked through so far: the check is
 * shown channel by channel, so a row not yet reached still reads "checking".
 */
export function channelStatus(
  key: ChannelKey,
  step: Step,
  {
    connected,
    report,
    revealed = Number.POSITIVE_INFINITY,
  }: { connected: boolean; report?: Report; revealed?: number },
): Status {
  switch (step) {
    case "drafted":
      return "drafted";
    case "discarded":
      return "discarded";
    case "publishing":
      return connected ? "publishing" : "drafted";
    case "verifying":
      return connected ? "published" : "drafted";
    case "reported": {
      const index = report?.results.findIndex((r) => r.key === key) ?? -1;
      const row: ChannelResult | undefined = report?.results[index];
      if (!row || index >= revealed) return connected ? "checking" : "drafted";
      if (row.state === "verified") return "verified";
      if (row.state === "queued") return "queued";
      return "failed";
    }
  }
}

export const STATUS_LABEL: Readonly<Record<Status, string>> = {
  drafted: "Drafted",
  discarded: "Discarded",
  publishing: "Publishing",
  published: "Published",
  checking: "Checking",
  verified: "Verified",
  failed: "Failed silently",
  queued: "Queued, not sent",
};

export type Tone = "ok" | "warn" | "crit" | "neutral" | "accent";

export const STATUS_TONE: Readonly<Record<Status, Tone>> = {
  drafted: "neutral",
  discarded: "neutral",
  publishing: "accent",
  published: "accent",
  checking: "accent",
  verified: "ok",
  failed: "crit",
  queued: "warn",
};

/** A clock time for the report, in the visitor's own zone, 24 hour. */
export const clock = (iso: string): string =>
  new Date(iso).toLocaleTimeString("en-CA", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
