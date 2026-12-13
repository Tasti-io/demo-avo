/**
 * The venue's own public page, as HTML.
 *
 * It exists so the agent has something true to check. This function draws whatever
 * banner it is given and nothing else; deciding whether there is a banner at all (a
 * valid, unexpired signature) is server/venue.ts's job. Every piece of text is escaped,
 * because the banner is words a stranger typed.
 *
 * Self-contained on purpose: no fonts, scripts or images from anywhere, so the page the
 * verifier fetches is the whole page.
 */
import { GROUP } from "../harbour/group.js";
import { type MenuItemId, menuItem } from "../harbour/menu.js";
import { escapeHtml as esc } from "./html.js";

/** The few dishes the page shows, from the shared Harbour & Co menu. */
export const SHOWN: readonly MenuItemId[] = ["margherita", "half-chicken", "avocado-toast", "latte"];

/** Integer cents as dollars: 2650 is "$26.50". */
export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  return `${sign}$${Math.floor(abs / 100).toLocaleString("en-CA")}.${String(abs % 100).padStart(2, "0")}`;
}

const STYLE = `
*{margin:0;padding:0;box-sizing:border-box}
:root{--ink:#1b1a18;--mid:#57534e;--faint:#8a857d;--rule:#e5e1d8;--paper:#fff;--canvas:#f3f1ec;--teal:#0f8a7a}
html{-webkit-text-size-adjust:100%}
body{font:15px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--canvas);color:var(--ink);-webkit-font-smoothing:antialiased}
.banner{background:var(--teal);color:#fff;padding:13px 20px;font-size:14.5px;font-weight:500;display:flex;align-items:center;gap:10px}
.dot{width:7px;height:7px;border-radius:50%;background:#fff;opacity:.85;flex:none}
.wrap{max-width:720px;margin:0 auto;padding:40px 20px 56px}
h1{font:400 40px/1.1 Georgia,"Times New Roman",serif;letter-spacing:-.01em}
.tag{color:var(--mid);margin-top:8px;font-size:16px}
.card{background:var(--paper);border:1px solid var(--rule);border-radius:10px;margin-top:24px;overflow:hidden}
.card h2{font:400 17px/1.3 Georgia,serif;padding:14px 18px;border-bottom:1px solid var(--rule)}
.row{display:flex;justify-content:space-between;gap:16px;padding:11px 18px;border-bottom:1px solid var(--rule);font-size:14.5px}
.row:last-child{border-bottom:0}
.row span:first-child{color:var(--mid)}
.price{font-variant-numeric:tabular-nums}
footer{margin-top:28px;font-size:13px;color:var(--faint);line-height:20px}
footer a{color:var(--teal)}
`;

/** The page, with the banner when there is one. */
export function renderVenuePage({ banner }: { banner: string | null }): string {
  const announcement = banner?.trim()
    ? `<div class="banner" role="status" data-announcement><span class="dot"></span>${esc(banner.trim())}</div>`
    : "";

  const hours = GROUP.hours
    .map(([days, time]) => `<div class="row"><span>${esc(days)}</span><span>${esc(time)}</span></div>`)
    .join("");

  const menu = SHOWN.map(menuItem)
    .filter((m) => m !== null)
    .map(
      (m) =>
        `<div class="row"><span>${esc(m.name)}</span><span class="price">${esc(formatCents(m.posCents))}</span></div>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(GROUP.name)}</title>
<meta name="robots" content="noindex">
<style>${STYLE}</style></head><body>
${announcement}
<div class="wrap">
  <h1>${esc(GROUP.name)}</h1>
  <p class="tag">${esc(GROUP.tagline)}</p>
  <div class="card"><h2>Hours</h2>${hours}</div>
  <div class="card"><h2>A few things we make</h2>${menu}</div>
  <footer>${esc(GROUP.address)} &middot; ${esc(GROUP.phone)}<br>
  This venue is invented. It is the public page used by a working demo at
  <a href="/" target="_top">avo.tasti.io</a>.</footer>
</div></body></html>`;
}
