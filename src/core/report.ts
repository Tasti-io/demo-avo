/**
 * What the agent tells the owner after it has looked.
 *
 * The report is built from what the check actually saw, never from what the publish step
 * claimed. Two channels have no connector in this demo, so they are reported as queued
 * with "nothing was sent". Reporting them as sent would be the exact failure the product
 * is built against.
 */
import { CHANNELS } from "./channels.js";
import type { ChannelResult, Report } from "./types.js";

/** What happened when the verifier went to look at the website. */
export type Sighting =
  /** The page answered; `found` says whether the approved words were in the announcement slot. */
  | { kind: "fetched"; found: boolean; signatureProblem: string | null }
  /** The page answered with an error status. */
  | { kind: "status"; status: number }
  /** The page could not be reached at all. */
  | { kind: "unreachable"; why: string }
  /** The address was not this demo's own page, so it was not fetched. */
  | { kind: "refused" };

export const QUEUED_NOTE = "no connector in this demo, so nothing was sent";

/** The sentence for the website row. Plain words; never an internal error message. */
export function websiteNote(s: Sighting): string {
  switch (s.kind) {
    case "fetched":
      if (s.found) return "fetched the page and found the exact words";
      return `fetched the page and the words are not on it${s.signatureProblem ? ` (${s.signatureProblem})` : ""}`;
    case "status":
      return `the page answered ${s.status}`;
    case "unreachable":
      return `could not reach the page (${s.why})`;
    case "refused":
      return "that address is not this demo's own page, so it was not fetched";
  }
}

/** The full report: the website as seen, the other two as queued. */
export function buildReport({
  checkedUrl,
  at,
  sighting,
}: {
  checkedUrl: string;
  at: string;
  sighting: Sighting;
}): Report {
  const results: ChannelResult[] = CHANNELS.map((c) =>
    c.connected
      ? {
          key: c.key,
          channel: c.label,
          state: sighting.kind === "fetched" && sighting.found ? "verified" : "not found",
          live: true,
          note: websiteNote(sighting),
        }
      : { key: c.key, channel: c.label, state: "queued", live: false, note: QUEUED_NOTE },
  );
  return { checkedUrl, at, results };
}

/** True when every connected channel was seen with the owner's words on it. */
export const allVerified = (r: Report): boolean => r.results.filter((x) => x.live).every((x) => x.state === "verified");
