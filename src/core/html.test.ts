import { describe, expect, it } from "vitest";
import { announcementOn, decodeEntities, escapeHtml, pageShows, pageText } from "./html.js";

const AWKWARD = [
  "Closed Saturday for a private event. Back Sunday at 8:00.",
  "Fish & chips are back",
  "We're open 'til 9",
  'The "big" breakfast',
  "<script>alert(1)</script>",
  "5 < 6 > 4",
  "&amp; already escaped",
  "Café crème, 4,50 €",
  "Emoji too 🥐",
  "",
];

describe("escapeHtml and decodeEntities are a round trip", () => {
  it.each(AWKWARD)("%j", (text) => {
    expect(decodeEntities(escapeHtml(text))).toBe(text);
  });

  it("escapes the five characters that can break out", () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
    );
  });

  it("leaves nothing executable", () => {
    expect(escapeHtml("<script>x</script>")).not.toContain("<script>");
  });
});

describe("decodeEntities", () => {
  it.each([
    ["&amp;", "&"],
    ["&lt;&gt;", "<>"],
    ["&quot;&#39;&apos;", `"''`],
    ["&#x27;", "'"],
    ["&#X27;", "'"],
    ["&#233;", "é"],
    ["&#x1F950;", "🥐"],
    ["&middot;", String.fromCharCode(0xb7)],
    ["&nbsp;", String.fromCharCode(0xa0)],
    ["&amp;lt;", "&lt;"],
    ["&unknown;", "&unknown;"],
    ["&#99999999;", "&#99999999;"],
    ["no entities", "no entities"],
  ])("%j becomes %j", (input, out) => {
    expect(decodeEntities(input)).toBe(out);
  });
});

describe("pageText", () => {
  it("drops tags, scripts, styles and comments", () => {
    expect(pageText("<style>b{}</style><p>Hi <b>there</b></p><script>x()</script><!-- note -->")).toBe("Hi there");
  });
  it("folds whitespace", () => {
    expect(pageText("<p>a\n   b\t c</p>")).toBe("a b c");
  });
});

describe("the announcement slot", () => {
  const page = (slot: string) => `<html><body><h1>Harbour &amp; Co</h1>${slot}<p>Fish &amp; chips</p></body></html>`;

  it("is read from the element marked data-announcement", () => {
    const html = page(`<div class="banner" data-announcement><span class="dot"></span>Back &amp; better</div>`);
    expect(announcementOn(html)).toBe("Back & better");
  });

  it("is null when the page has no announcement", () => {
    expect(announcementOn(page(""))).toBeNull();
  });

  it("finds the exact approved words", () => {
    const html = page(`<div data-announcement>We&#39;re closed Saturday</div>`);
    expect(pageShows(html, "We're closed Saturday")).toBe(true);
  });

  it("does not count words that appear elsewhere on the page", () => {
    // The heading says "Harbour & Co"; a banner with those words was refused, so it is not there.
    expect(pageShows(page(""), "Harbour & Co")).toBe(false);
    expect(pageShows(page("<div data-announcement>Open late</div>"), "Fish & chips")).toBe(false);
  });

  it("does not forgive a dropped word", () => {
    const html = page("<div data-announcement>Closed Saturday</div>");
    expect(pageShows(html, "Closed Saturday for a private event")).toBe(false);
  });

  it("forgives a wrapped line", () => {
    const html = page("<div data-announcement>Closed\n   Saturday</div>");
    expect(pageShows(html, "Closed Saturday")).toBe(true);
  });

  it("never verifies empty words", () => {
    expect(pageShows(page("<div data-announcement>x</div>"), "   ")).toBe(false);
  });
});
