/**
 * zod at every boundary the functions own: what a visitor may send, and what the model
 * must return before its words go anywhere near a page.
 */
import { z } from "zod";
import { MAX_SENTENCE } from "../src/core/channels.js";

/** POST /api/draft. The sentence is checked for length separately, so an essay gets prepared drafts, not a 400. */
export const draftRequest = z.object({ sentence: z.string().max(10_000).optional().default("") });

/** POST /api/publish. */
export const publishRequest = z.object({
  text: z.string().trim().min(1, "nothing to publish").max(MAX_SENTENCE),
  broken: z.boolean().optional().default(false),
});

/** POST /api/verify. */
export const verifyRequest = z.object({
  token: z.string().max(4_000),
  text: z.string().trim().min(1).max(MAX_SENTENCE),
});

/** The write_drafts tool's input, as the model must fill it. */
export const modelDrafts = z.object({
  kind: z.enum(["general", "hours", "promo", "closure"]),
  website: z.string().trim().min(1),
  meta: z.string().trim().min(1),
  google_business: z.string().trim().min(1),
});
export type ModelDrafts = z.infer<typeof modelDrafts>;

/** Read a JSON body without ever throwing: bad JSON is an empty object, which the schema then refuses. */
export async function jsonBody(request: Request, maxBytes = 16_384): Promise<unknown> {
  const text = await request.text().catch(() => "");
  if (text.length > maxBytes) return {};
  try {
    return JSON.parse(text || "{}");
  } catch {
    return {};
  }
}
