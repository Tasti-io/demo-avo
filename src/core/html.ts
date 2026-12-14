/**
 * The two halves of putting text on a page and reading it back.
 *
 * The venue page escapes everything it prints; the verifier decodes what it fetched
 * before looking for the approved words. If the two ever disagreed, an announcement with
 * an apostrophe in it would be reported missing from a page that shows it, so the pair
 * is tested as a round trip.
 */

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Text to HTML text: the five characters that can break out of an element or an attribute. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: String.fromCharCode(0xa0),
  middot: String.fromCharCode(0xb7),
};

/** HTML text back to text: named, decimal and hex entities, in one pass so "&amp;lt;" stays "&lt;". */
export function decodeEntities(html: string): string {
  return html.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, body: string) => {
    if (body.startsWith("#")) {
      const hex = body[1] === "x" || body[1] === "X";
      const code = hex ? Number.parseInt(body.slice(2), 16) : Number(body.slice(1));
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return NAMED[body.toLowerCase()] ?? whole;
  });
}

/** The visible text of a page, roughly: tags and scripts gone, entities decoded, whitespace folded. */
export function pageText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ");
  return decodeEntities(stripped).replace(/\s+/g, " ").trim();
}

/**
 * The text of the announcement slot on a page (the element marked data-announcement), or
 * null when the page has no announcement. Looking in the slot, not anywhere on the page,
 * matters: a banner that says "Harbour & Co" would otherwise be "found" in the page's own
 * heading on a page that refused it.
 */
export function announcementOn(html: string): string | null {
  const slot = html.match(/<(\w+)\b[^>]*\bdata-announcement\b[^>]*>([\s\S]*?)<\/\1>/i);
  return slot ? pageText(slot[2] ?? "") : null;
}

/**
 * Whether a page's announcement slot shows these exact words. Whitespace is folded on both
 * sides, because a renderer may wrap a line; nothing else is forgiven, because a banner that
 * drops a word is not the banner the owner approved.
 */
export function pageShows(html: string, words: string): boolean {
  const want = words.replace(/\s+/g, " ").trim();
  const slot = announcementOn(html);
  return want.length > 0 && slot !== null && slot.includes(want);
}
