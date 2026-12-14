/**
 * The three channels and the house style of each. One announcement, three rooms: writing
 * the same sentence into all three is the failure this demo exists to prevent.
 */
import type { ChannelKey } from "./types.js";

export interface ChannelSpec {
  readonly key: ChannelKey;
  /** As the report names it. */
  readonly label: string;
  /** Where a customer reads it. */
  readonly where: string;
  /** The register, in one line, as the page describes it. */
  readonly register: string;
  /** Longest draft the channel takes, in characters. */
  readonly maxChars: number;
  /** Whether this demo can really publish to it and check it. */
  readonly connected: boolean;
}

export const CHANNELS: readonly ChannelSpec[] = [
  {
    key: "website",
    label: "Website banner",
    where: "the top of the venue's own page",
    register: "A notice, not a message. The shortest true version.",
    maxChars: 90,
    connected: true,
  },
  {
    key: "meta",
    label: "Instagram and Facebook",
    where: "a caption for both",
    register: "A note to people who already follow you.",
    maxChars: 400,
    connected: false,
  },
  {
    key: "google_business",
    label: "Google Business",
    where: "the profile customers see in search",
    register: "A record, written for someone who has never been.",
    maxChars: 400,
    connected: false,
  },
];

export const CHANNEL_KEYS: readonly ChannelKey[] = CHANNELS.map((c) => c.key);

/** The longest sentence a visitor may hand Avo. A sentence is a sentence. */
export const MAX_SENTENCE = 280;

/** Look a channel up by key. */
export function channel(key: ChannelKey): ChannelSpec {
  const spec = CHANNELS.find((c) => c.key === key);
  if (!spec) throw new Error(`unknown channel ${key}`);
  return spec;
}

/** Trim a draft to what its channel takes, on a word boundary where there is one. */
export function fitToChannel(key: ChannelKey, text: string): string {
  const max = channel(key).maxChars;
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd();
}
