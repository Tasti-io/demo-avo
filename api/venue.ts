/**
 * GET /venue?a=<signed announcement>  (rewritten to /api/venue in vercel.json)
 *
 * The venue's public page. The banner is there only when the signature verifies.
 */
import type { Env } from "../server/budget.js";
import { html, methodNotAllowed } from "../server/http.js";
import { type Signer, signerFromEnv } from "../server/sign.js";
import { renderVenue } from "../server/venue.js";

export interface Deps {
  signer: () => Signer;
}

export function createHandler(deps: Deps) {
  return function handle(request: Request): Response {
    if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed("GET");
    const token = new URL(request.url).searchParams.get("a");
    return html(renderVenue(token, deps.signer()));
  };
}

const env = (): Env => process.env;
const handle = createHandler({ signer: () => signerFromEnv(env()) });

export function GET(request: Request): Response {
  return handle(request);
}
