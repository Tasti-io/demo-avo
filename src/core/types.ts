/**
 * The shapes that cross the wire between the page and the functions. The page checks
 * every response against src/app/schema.ts before it draws anything from it.
 */

/** The three places an announcement goes. */
export type ChannelKey = "website" | "meta" | "google_business";

/** What the owner's sentence was about, as the model (or the prepared drafts) read it. */
export type Kind = "general" | "hours" | "promo" | "closure";

/** One text per channel, each in that channel's own register. */
export type Drafts = Readonly<Record<ChannelKey, string>>;

/** Drafts, ready for the owner to approve. Nothing has been published. */
export interface Drafted {
  readonly declined?: undefined;
  readonly kind: Kind;
  readonly channels: Drafts;
  /** "live" when a model wrote them for this sentence, "prepared" when they are stored examples. */
  readonly source: "live" | "prepared";
  /** Why the drafts are prepared ones, in words, or null. */
  readonly notice: string | null;
}

/** The sentence was not an announcement. The page shows a fixed reply, never the model's prose. */
export interface Declined {
  readonly declined: true;
}

export type DraftResult = Drafted | Declined;

/** What the approval step hands back: the signed announcement and the page that should now carry it. */
export interface Published {
  readonly token: string;
  readonly venuePath: string;
}

/**
 * Where a channel stands after the check.
 *  - verified:   the page was fetched and the exact approved words are on it
 *  - not found:  the page was fetched (or could not be) and the words are not on it
 *  - queued:     no connector exists in this demo, so nothing was sent, and the report says so
 */
export type ChannelState = "verified" | "not found" | "queued";

export interface ChannelResult {
  readonly key: ChannelKey;
  readonly channel: string;
  readonly state: ChannelState;
  /** True when a real publish and a real check happened for this channel. */
  readonly live: boolean;
  readonly note: string;
}

/** The agent's report: what it checked, where, and when it looked. */
export interface Report {
  readonly checkedUrl: string;
  /** ISO time of the check, not of the publish. */
  readonly at: string;
  readonly results: readonly ChannelResult[];
}

/** Whether live drafting is on, so the page can say which mode it is in before anyone types. */
export interface Mode {
  readonly live: boolean;
  readonly maxSentence: number;
}
