/**
 * /api/draft
 *
 *   GET   which mode the demo is in (live drafting or prepared drafts). Costs nothing.
 *   POST  { sentence } -> three channel drafts, or { declined: true }.
 *
 * Nothing is published here. The response is a proposal that the visitor has to approve.
 *
 * Every failure after the sentence itself (too long, switched off, over budget, model
 * unreachable, model answered in the wrong shape) still answers 200 with prepared drafts
 * and a notice saying why, so the loop stays walkable for whoever arrives next. An empty
 * sentence is the one 400: there is nothing to draft.
 */
import { draftAnnouncement } from "../server/anthropic.js";
import {
  type CheckBudget,
  callerAddress,
  checkSentence,
  createBudget,
  type Env,
  liveDraftsEnabled,
} from "../server/budget.js";
import { json, methodNotAllowed } from "../server/http.js";
import { draftRequest, jsonBody } from "../server/schema.js";
import { cannedDraft } from "../src/core/canned.js";
import { MAX_SENTENCE } from "../src/core/channels.js";
import type { DraftResult, Mode } from "../src/core/types.js";

export interface Deps {
  env: () => Env;
  checkBudget: CheckBudget;
  draft: typeof draftAnnouncement;
}

export function createHandler(deps: Deps) {
  return async function handle(request: Request): Promise<Response> {
    if (request.method === "GET" || request.method === "HEAD") {
      return json({ live: liveDraftsEnabled(deps.env()), maxSentence: MAX_SENTENCE } satisfies Mode);
    }
    if (request.method !== "POST") return methodNotAllowed("GET, POST");

    const body = draftRequest.safeParse(await jsonBody(request));
    const raw = body.success ? body.data.sentence : "";
    const check = checkSentence(raw);
    if (!check.ok && check.empty) return json({ error: check.reason }, 400);
    if (!check.ok) return json(cannedDraft(raw, check.reason) satisfies DraftResult);

    const sentence = check.sentence;
    const blocked = deps.checkBudget(callerAddress(request.headers));
    // Still walk the loop, on prepared text, and say so on the page.
    if (blocked) return json(cannedDraft(sentence, blocked) satisfies DraftResult);

    try {
      const answer = await deps.draft({ sentence, apiKey: deps.env().ANTHROPIC_API_KEY });
      if (answer.declined) return json({ declined: true } satisfies DraftResult);
      return json({ ...answer.drafted, source: "live", notice: null } satisfies DraftResult);
    } catch (err) {
      // A provider hiccup should not end the demo in front of whoever is watching, and
      // the internal error stays inside: it can carry provider text nobody vetted.
      const why =
        err instanceof Error && err.name === "TimeoutError"
          ? "the model took too long just now"
          : "the model could not be reached just now";
      return json(cannedDraft(sentence, `${why}, so these are prepared examples`) satisfies DraftResult);
    }
  };
}

const env = () => process.env;
const handle = createHandler({ env, checkBudget: createBudget({ env }), draft: draftAnnouncement });

export function GET(request: Request): Promise<Response> {
  return handle(request);
}

export function POST(request: Request): Promise<Response> {
  return handle(request);
}
