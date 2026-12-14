# Avo

Say it once. Avo drafts the announcement for the website, Instagram and Google, publishes only what you approve, and checks the live page before it reports anything as done.

[![Live demo](https://img.shields.io/badge/live-avo.tasti.io-0abab5)](https://avo.tasti.io)
[![CI](https://github.com/Tasti-io/demo-avo/actions/workflows/ci.yml/badge.svg)](https://github.com/Tasti-io/demo-avo/actions/workflows/ci.yml)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)](tsconfig.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-121615)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/verified-dark.png">
  <img alt="Avo after one sentence: three drafts drawn as a website banner, an Instagram post and a Google Business update; the verification pass showing the website verified on the live page and the other two queued, not sent; the venue's public page beside it carrying the banner" src="docs/media/verified-light.png">
</picture>

## Try it

Open **[avo.tasti.io](https://avo.tasti.io)**, press **Closure**, then the send arrow. Read the three drafts, press **Approve and publish**, and watch Avo fetch the venue page and check its own words are on it.

Then do it again and press **approve, but break the handoff**. The banner is signed with a corrupted signature, the venue page refuses it, and Avo reports that it looked and did not find its words. A check that cannot fail would prove nothing.

## What it proves

**The job.** An owner has one thing to say, "closed Saturday for a private event", and three places it has to be, each in its own register: a one-line notice on the website, a note to followers on Instagram and Facebook, a factual record on Google Business. Writing it three ways takes twenty minutes. The real cost is that one of them quietly does not happen, and the owner finds out from a customer standing at a closed door.

**The number it surfaces.** One time: when the agent looked at the live page and found (or did not find) the exact approved words. Not when it sent them.

**What it will not do.** Report a channel it cannot check as sent. Instagram and Google have no connector in this demo, so they are reported as **queued, not sent**. It also will not invent a reason, a date or an offer the owner did not give, and it will not answer anything that is not an announcement.

| Verified, light                                   | Verified, dark                                  | Phone                                              |
| ------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------- |
| ![Verified, light](docs/media/verified-light.png) | ![Verified, dark](docs/media/verified-dark.png) | ![The loop at 375 px](docs/media/mobile-light.png) |

<details>
<summary>The broken handoff, the thinking state and "How it works"</summary>

![Approve, but break the handoff: the website row reads failed silently](docs/media/failed-light.png)

![Avo writing: the Tasti orbit loader, the shimmer line and skeletons in the shape of the three surfaces](docs/media/thinking-light.png)

![How it works: the loop as six numbered steps, the one rule, the guards](docs/media/how-it-works-light.png)

</details>

## Architecture

```mermaid
flowchart LR
  page["Page<br/>src/app"] -- "POST sentence" --> draft["api/draft.ts"]
  draft --> sentence{"checkSentence<br/>280 chars"}
  sentence --> budget{"checkBudget<br/>kill switch, rate limit"}
  budget --> model["server/anthropic.ts<br/>write_drafts tool"]
  model --> zod{"zod<br/>modelDrafts"}
  zod --> drafts["Three drafts<br/>source: live"]
  model -. prose .-> declined["declined: true<br/>fixed reply"]
  sentence -. too long .-> canned["Prepared drafts<br/>src/core/canned.ts"]
  budget -. refused .-> canned
  model -. failed .-> canned
  zod -. wrong shape .-> canned
  drafts --> page
  canned --> page
  page -- "approve: POST text" --> publish["api/publish.ts<br/>HMAC sign"]
  publish -- "/venue?a=token" --> page
  page -- "POST token, text" --> verify["api/verify.ts"]
  verify -- "GET as a visitor" --> venue["/venue<br/>banner only if signature holds"]
  venue --> verify
  verify --> report["src/core/report.ts<br/>verified / not found / queued"]
  report --> page
```

```mermaid
sequenceDiagram
  autonumber
  actor O as Owner
  participant P as Page (React)
  participant D as /api/draft
  participant M as Anthropic API
  participant S as /api/publish
  participant V as /venue
  participant C as /api/verify
  O->>P: "closed saturday, private event, back sunday"
  P->>D: POST sentence
  D->>M: One request, one tool: write_drafts
  M-->>D: website, meta, google_business
  D-->>P: Three drafts (zod-checked, fitted per channel)
  P-->>O: Banner, post and update, all "Drafted"
  O->>P: Approve and publish
  P->>S: POST website text
  S-->>P: Signed token, /venue?a=token
  P->>C: POST token, text
  C->>V: GET /venue?a=token (as any visitor)
  V-->>C: HTML, banner only for a valid signature
  C->>C: Read the announcement slot, look for the exact words
  C-->>P: Report: verified or not found, two queued, checked at 16:18:24
  P-->>O: Channel by channel: Verified, Queued, Queued
```

More in [docs/architecture.md](docs/architecture.md).

## The one rule

**The model drafts. Code publishes, and code checks.**

Claude is called in exactly one file (`server/anthropic.ts`, and a test fails if that changes), to do the one thing a model is good at here: write the same fact in three registers. Approval is a human click. Publishing is an HMAC signature. Checking is an HTTP request and a string search in the page's announcement slot. Nothing is reported as done until it has been checked where a customer would see it.

## Guards

Strongest first. Every refusal after the sentence itself still answers with prepared drafts and the reason in words, and those go through the same publish and verify path as live ones.

1. **Provider spend cap** on the Anthropic workspace the key belongs to. Enforced by the provider, so code cannot bypass it.
2. **Kill switch.** `DEMO_LIVE_DRAFTS=false` serves prepared drafts, and the page says so before anyone types.
3. **Short in, short out.** 280 characters in, 700 tokens out, each draft fitted to its channel (the banner to 90 characters).
4. **Rate limit.** 8 drafts per address per hour and 300 per instance per day. Per instance, which is why guard 1 exists.
5. **A fixed refusal.** A sentence that is not an announcement gets the same reply every time. The model's prose never reaches the page.
6. **A verifier that only looks at home.** It fetches `/venue` on this demo's own host (localhost, `avo.tasti.io`, `*.vercel.app`), never follows a redirect, and times out after 10 seconds. A spoofed Host header does not turn it into a fetch-anything service.

Nothing is kept: no database, no file write, no log of what a visitor typed. Each announcement exists only in that visitor's signed URL, for an hour.

## Decisions

<details>
<summary><b>Sign the publish payload, over a database row</b></summary>

We chose to carry the approved banner inside an HMAC-signed, hour-long token, over storing it, because a public demo should keep nothing a stranger typed. Signing is also what makes the check honest: if the venue page rendered whatever the URL said, verification could never fail. With a signature, a tampered, expired or corrupted payload produces a page with no banner, and the agent reports exactly that.
</details>

<details>
<summary><b>Verify against the live page, over trusting the publish response</b></summary>

We chose to fetch the public page over HTTP and read it like a visitor, over marking the channel done when the publish call returned 200, because "the API said OK" is precisely the moment most tools stop and the moment real handoffs fail quietly. The timestamp in the report is when the agent looked, not when it sent.
</details>

<details>
<summary><b>Read the announcement slot, over searching the whole page</b></summary>

We chose to look only inside the element marked `data-announcement`, over a substring search of the HTML, because the page's own heading says "Harbour & Co". A banner with those words, refused by the signature check, would otherwise be "found" on a page that does not show it.
</details>

<details>
<summary><b>Queued, over sent, for channels with no connector</b></summary>

We chose to report Instagram and Google as queued with "nothing was sent", over a simulated success, because a demo of an agent that reports what it did not check would be a demo of the exact failure the product is built against.
</details>

<details>
<summary><b>A fixed refusal, over passing the model's reply through</b></summary>

We chose `tool_choice: auto` and treat "no tool call" as a refusal with a fixed reply, over forcing the tool or echoing what the model said, because a public page carrying our name should not display whatever a stranger can coax out of a model, and the honest answer to "write me a poem" never varies.
</details>

<details>
<summary><b>Prepared drafts through the same loop, over an error page</b></summary>

We chose to answer every budget, outage and shape failure with prepared drafts plus a notice, over a 4xx or 5xx, so whoever arrives after the budget is spent still walks the whole loop, including a real signed publish and a real verification. The page says which mode it is in.
</details>

<details>
<summary><b>Plain fetch, over the Anthropic SDK</b></summary>

We chose one `fetch` with a 20 second abort signal, over the SDK, because the demo makes one kind of request, and one less dependency is one less thing to audit in a public repository. `cleanKey()` strips invisible characters a paste can smuggle into the key before it becomes a header.
</details>

<details>
<summary><b>Vite and Vercel Functions, over Next.js</b></summary>

We chose a static Vite build plus four `api/*.ts` functions with Web `Request`/`Response`, over a framework, because the page needs no server rendering. `dev/vite-api.ts` serves the same handlers in-process during `npm run dev` and `vite preview`, including the `/venue` rewrite, so the end-to-end test runs the real verifier over real HTTP.
</details>

## Run it locally

Node 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:3020, page and functions together
```

Without a key every sentence gets prepared drafts, and publish and verify still run for real. For live drafts, copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`. On Vercel the same variables are project settings:

| Variable              | Meaning                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`   | Key for the drafting call. Absent means prepared drafts.                                          |
| `DEMO_LIVE_DRAFTS`    | `false` is the kill switch.                                                                       |
| `DEMO_SIGNING_SECRET` | HMAC secret for the signed announcement. Set it in production; locally a public fallback is used. |

## Tests

```bash
npm run typecheck  # tsc, strict + noUncheckedIndexedAccess
npm run lint       # Biome
npm test           # Vitest: 341 tests, no network, no key
npm run e2e        # builds, then Playwright: 9 smoke tests x desktop 1440 px and phone 375 px
npm run media      # re-captures docs/media and public/og.png from the running app
```

What is covered:

- **Core** (`src/core/*.test.ts`): escape and decode as a round trip over awkward text, the announcement slot (words elsewhere on the page do not count, a dropped word is not forgiven), prepared drafts (every set fits its channels, no em dashes, three different texts), channel fitting at every length around each limit, the verifier's host allowlist against spoofed and internal hosts, the report for every kind of sighting, the venue page from the shared Harbour & Co data.
- **Server** (`server/*.test.ts`): signing, tampering, corrupted signatures, wrong-shape payloads, expiry and clock skew with a controlled clock, secrets from the environment; sentence checks, the kill switch, hourly and daily limits with a controlled clock; key cleaning, refusals that never echo the model, wrong-shape tool calls, the exact request sent to the model.
- **Endpoints** (`api/*.test.ts`): every draft failure path answers with prepared drafts and a notice that leaks no internals; publish signs and breaks on request; the venue page refuses bad signatures; the verifier runs a full in-process round trip (publish, venue, fetch) and catches the broken handoff, error statuses, redirects, timeouts and foreign hosts. A repository test enforces the one rule (one file calls the model), the dependency rule, `.js` specifiers, nothing kept, and no em dashes anywhere a visitor can read.
- **End to end** (`e2e/smoke.spec.ts`): against the built app with live drafting off, one sentence goes all the way to a verified banner inside the venue iframe, the broken handoff reads failed silently, discard sends nothing, Enter drafts, an essay gets the reason, the theme toggle persists, nothing overflows at 375 px.

The old `scripts/selftest.mjs` checks (25) are all carried over into these files.

## Project layout

```
src/
  core/        pure domain: channels, canned drafts, html, venue page, origin allowlist, report (+ tests)
  harbour/     vendored Harbour & Co data (node ../harbour-data/sync.mjs .), never edited here
  ui/          tokens.css (vendored), fonts, Frame, Button, Card, Chip/Dot, Count, Skeleton, AvoMark, TastiLoader
  app/         the tool: Avo (state machine), Surfaces, Verification, VenueFrame, HowItWorks, api client
api/           draft.ts, publish.ts, venue.ts, verify.ts: Vercel functions (+ tests)
server/        anthropic.ts (the one model call), budget.ts, sign.ts, schema.ts, venue.ts
dev/           vite-api.ts: serves api/*.ts in-process for dev and preview
e2e/           Playwright smoke test and media capture
docs/          architecture.md, media/
```

---

Part of the [Tasti.io demos](https://demo.tasti.io). The venue is the fictional Harbour & Co from [harbour-data](https://github.com/Tasti-io/harbour-data); the product these demos come from is [Tasti Desk](https://desk.tasti.io), where Avo is the assistant. Harbour & Co is invented. The machinery is not.
