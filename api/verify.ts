/**
 * POST /api/verify  { token, text } -> Report
 *
 * Go and look at the page, then report.
 *
 * This is the whole argument of the product in one request. Most tools mark a thing
 * published the moment they have handed it off, which means the owner finds out it never
 * arrived from a customer. This fetches the public page over the network, like any
 * visitor, decodes what the renderer escaped, and looks for the exact words in the
 * announcement slot. If they are not there it says so, and that answer is as real as the
 * other one; the demo has a button that forces it.
 *
 * The two external channels are reported as queued, not sent, because in this demo no
 * connector exists for them. Saying "sent" would be the exact lie the product is built
 * against.
 */
import type { Env } from "../server/budget.js";
import { json, methodNotAllowed } from "../server/http.js";
import { jsonBody, verifyRequest } from "../server/schema.js";
import { type Signer, signerFromEnv } from "../server/sign.js";
import { pageShows } from "../src/core/html.js";
import { isOwnHost, schemeOf, venueUrl, withoutToken } from "../src/core/origin.js";
import { buildReport, type Sighting } from "../src/core/report.js";
import type { Report } from "../src/core/types.js";

export interface Deps {
  env: () => Env;
  signer: () => Signer;
  fetchImpl: typeof fetch;
  now: () => Date;
  timeoutMs?: number;
}

/** Where this request came in, as the visitor's browser saw it. */
function origin(request: Request): { scheme: "http" | "https"; host: string } {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  return {
    scheme: schemeOf(request.headers.get("x-forwarded-proto"), url.protocol),
    host: host.split(",")[0]?.trim() ?? "",
  };
}

export function createHandler(deps: Deps) {
  return async function handle(request: Request): Promise<Response> {
    if (request.method !== "POST") return methodNotAllowed("POST");
    const body = verifyRequest.safeParse(await jsonBody(request));
    if (!body.success) return json({ error: "nothing to verify" }, 400);
    const { token, text } = body.data;

    const { scheme, host } = origin(request);
    const url = venueUrl(scheme, host, token);
    const at = deps.now().toISOString();

    let sighting: Sighting;
    if (!isOwnHost(host)) {
      sighting = { kind: "refused" };
    } else {
      // Vercel's protection on preview deployments would answer 401 to our own fetch.
      // When the platform provides an automation bypass, the verifier presents it.
      const bypass = deps.env().VERCEL_AUTOMATION_BYPASS_SECRET;
      try {
        const page = await deps.fetchImpl(url, {
          headers: {
            "user-agent": "tasti-avo-demo-verifier",
            ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}),
          },
          redirect: "manual",
          signal: AbortSignal.timeout(deps.timeoutMs ?? 10_000),
        });
        if (!page.ok) {
          sighting = { kind: "status", status: page.status };
        } else {
          const found = pageShows(await page.text(), text);
          // Only named when the words are missing, as the likely reason.
          const signature = found ? null : deps.signer().verify(token);
          sighting = { kind: "fetched", found, signatureProblem: signature && !signature.ok ? signature.reason : null };
        }
      } catch (err) {
        const why =
          err instanceof Error && err.name === "TimeoutError" ? "it took too long to answer" : "network error";
        sighting = { kind: "unreachable", why };
      }
    }

    return json(buildReport({ checkedUrl: withoutToken(url), at, sighting }) satisfies Report);
  };
}

const env = (): Env => process.env;
const handle = createHandler({
  env,
  signer: () => signerFromEnv(env()),
  fetchImpl: (input, init) => fetch(input, init),
  now: () => new Date(),
});

export function POST(request: Request): Promise<Response> {
  return handle(request);
}
