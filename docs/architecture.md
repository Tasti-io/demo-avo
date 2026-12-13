# Architecture

Avo is a static React page and four small Vercel functions. The page draws; one function
drafts with a model; three functions sign, serve and check, with no model anywhere near them.
A pure core holds every rule in between.

## The dependency rule

```
src/app  ──┐
           ├──> src/core   (pure: no I/O, no clock, no network, no env)
api/     ──┤         └──> src/harbour  (vendored Harbour & Co data, never edited here)
           └──> server/    (the model call, budget guards, signing, request schemas)
```

- `src/core` imports nothing but its own files and `src/harbour`. It holds the channel specs,
  the prepared drafts, the venue page renderer, HTML escaping and the announcement-slot reader,
  the host allowlist for the verifier, and the report builder. A test reads it and fails on
  `Date.now`, `fetch`, `process.env`, `Math.random` or any `node:` import.
- `server/` holds what only the functions need: `anthropic.ts` (the one model call, plain
  `fetch`), `budget.ts` (sentence length, kill switch, rate limits, with an injectable clock),
  `sign.ts` (HMAC signing with an injectable clock and secret), `schema.ts` (zod for request
  bodies and the model's tool input), `venue.ts` (signature decides whether there is a banner).
- Each `api/<action>.ts` exports `createHandler(deps)` plus `GET`/`POST`. The model call, the
  signer, `fetch` and the clock are injected, so every path is tested without a network.
- `src/app` validates every response with zod (`src/app/api.ts`) and only draws it. Channel
  chips are derived from the loop step and the report (`src/app/status.ts`), never stored.

## One announcement

1. The page POSTs `{ sentence }` to `/api/draft`. Empty is a 400; over 280 characters, switched
   off, over budget, model slow or unreachable, or a reply of the wrong shape all answer 200 with
   prepared drafts and a notice in words.
2. `draftAnnouncement` sends one request with one tool, `write_drafts`. A tool call is checked
   with zod and each draft is fitted to its channel. No tool call means the sentence was not an
   announcement: the answer is `{ declined: true }` and the model's prose is dropped.
3. The visitor approves. The page POSTs the website draft to `/api/publish`, which signs
   `{ text, at }` with HMAC-SHA256 and returns `/venue?a=<token>`. "Break the handoff" signs and
   then corrupts the signature, on purpose.
4. `/venue` (rewritten to `/api/venue`) renders the venue page. The banner, marked
   `data-announcement`, appears only when the signature verifies and is under an hour old.
5. The page POSTs `{ token, text }` to `/api/verify`. It builds the venue address from the
   request's own scheme and host, refuses any host that is not this demo's, fetches the page
   like a visitor (no redirects, 10 second timeout), decodes the announcement slot and looks for
   the exact words. The report says verified, not found, or queued for the two channels with no
   connector, with the time it looked.

Nothing is stored. The announcement lives only in the visitor's own signed URL.

## Local development

`dev/vite-api.ts` (from the pilot demo) serves `api/*.ts` in-process for `vite` and
`vite preview`, with Web `Request`/`Response`, the same contract Vercel uses. It also applies
the same `/venue` rewrite as `vercel.json`, so the verifier can fetch the venue page locally,
and in the end-to-end test, over real HTTP.

## Import specifiers

Code that runs inside a function (`api/`, `server/`, `src/core/`, `src/harbour/`) imports with
a `.js` extension, which TypeScript maps to `.ts` and which still resolves after Vercel compiles
each file to ESM on its own. A test enforces it. Browser-only code (`src/app/`, `src/ui/`) is
bundled by Vite and imports without extensions.

## Preview deployments

Vercel's deployment protection would answer the verifier's own fetch with a 401 on a preview.
When the project provides `VERCEL_AUTOMATION_BYPASS_SECRET`, the verifier sends it as
`x-vercel-protection-bypass`; otherwise a protected preview honestly reports "the page answered
401" rather than a green tick.
