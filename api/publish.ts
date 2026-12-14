/**
 * POST /api/publish  { text, broken? } -> { token, venuePath }
 *
 * The approval step. Signing happens here, on the server, because the secret belongs
 * here. The response is the address of the public page carrying the announcement, which
 * the verifier then fetches like any other visitor would.
 *
 * `broken: true` signs the payload and then corrupts the signature on purpose. It is the
 * demo's way of showing that the check can come back negative, which is the only thing
 * that makes a positive result worth anything.
 */
import type { Env } from "../server/budget.js";
import { json, methodNotAllowed } from "../server/http.js";
import { jsonBody, publishRequest } from "../server/schema.js";
import { type Signer, signerFromEnv } from "../server/sign.js";
import type { Published } from "../src/core/types.js";

export interface Deps {
  signer: () => Signer;
}

export function createHandler(deps: Deps) {
  return async function handle(request: Request): Promise<Response> {
    if (request.method !== "POST") return methodNotAllowed("POST");
    const body = publishRequest.safeParse(await jsonBody(request));
    if (!body.success) return json({ error: "nothing to publish" }, 400);

    const signer = deps.signer();
    const signed = signer.sign({ text: body.data.text });
    const token = body.data.broken ? signer.breakToken(signed) : signed;
    return json({ token, venuePath: `/venue?a=${encodeURIComponent(token)}` } satisfies Published);
  };
}

const env = (): Env => process.env;
const handle = createHandler({ signer: () => signerFromEnv(env()) });

export function POST(request: Request): Promise<Response> {
  return handle(request);
}
