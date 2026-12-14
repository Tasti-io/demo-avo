import { describe, expect, it } from "vitest";
import { GROUP } from "../harbour/group.js";
import { menuItem } from "../harbour/menu.js";
import { announcementOn, pageShows } from "./html.js";
import { formatCents, renderVenuePage, SHOWN } from "./venue-page.js";

const TEXT = "Closed Saturday for a private event. Back Sunday at 8:00.";

describe("the venue page", () => {
  it("shows the banner it is given, in the announcement slot", () => {
    const html = renderVenuePage({ banner: TEXT });
    expect(pageShows(html, TEXT)).toBe(true);
  });

  it("has no announcement slot without a banner", () => {
    for (const banner of [null, "", "   "]) expect(announcementOn(renderVenuePage({ banner }))).toBeNull();
  });

  it("escapes anything injected into the banner", () => {
    const html = renderVenuePage({ banner: `<script>alert("x")</script><img src=x onerror=alert(1)>` });
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<img src=x");
    expect(announcementOn(html)).toBe(`<script>alert("x")</script><img src=x onerror=alert(1)>`);
  });

  it("is the invented group, from the shared Harbour & Co data", () => {
    const html = renderVenuePage({ banner: null });
    expect(html).toContain("Harbour &amp; Co");
    expect(html).toContain(GROUP.address);
    expect(html).toContain(GROUP.phone);
    for (const [days, hours] of GROUP.hours) {
      expect(html).toContain(days);
      expect(html).toContain(hours);
    }
    expect(html).toMatch(/This venue is invented/);
  });

  it("prices the dishes from the shared menu", () => {
    const html = renderVenuePage({ banner: null });
    for (const id of SHOWN) {
      const item = menuItem(id);
      expect(item).not.toBeNull();
      if (item) expect(html).toContain(formatCents(item.posCents));
    }
    expect(html).toContain("$21.00");
    expect(html).toContain("$26.50");
  });

  it("loads nothing from anywhere else", () => {
    const html = renderVenuePage({ banner: TEXT });
    expect(html).not.toMatch(/<script|<link|https?:\/\/(?!avo)/);
  });

  it("keeps the invented venue out of search results", () => {
    expect(renderVenuePage({ banner: null })).toContain('<meta name="robots" content="noindex">');
  });
});

describe("formatCents", () => {
  it.each([
    [0, "$0.00"],
    [5, "$0.05"],
    [575, "$5.75"],
    [2100, "$21.00"],
    [2650, "$26.50"],
    [123456, "$1,234.56"],
    [-250, "-$2.50"],
  ])("%i is %s", (c, out) => {
    expect(formatCents(c)).toBe(out);
  });
});
