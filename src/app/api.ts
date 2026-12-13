/**
 * The page's side of the four endpoints. Every answer is checked against a schema before
 * the page draws anything from it, so a wrong shape stops here instead of on the screen.
 */
import { z } from "zod";
import type { DraftResult, Mode, Published, Report } from "../core/types.js";

const drafts = z.object({ website: z.string(), meta: z.string(), google_business: z.string() });

export const draftSchema = z.union([
  z.object({ declined: z.literal(true) }),
  z.object({
    kind: z.enum(["general", "hours", "promo", "closure"]),
    channels: drafts,
    source: z.enum(["live", "prepared"]),
    notice: z.string().nullable(),
  }),
]) satisfies z.ZodType<DraftResult, unknown>;

export const modeSchema = z.object({ live: z.boolean(), maxSentence: z.number() }) satisfies z.ZodType<Mode, unknown>;

export const publishedSchema = z.object({ token: z.string(), venuePath: z.string() }) satisfies z.ZodType<
  Published,
  unknown
>;

export const reportSchema = z.object({
  checkedUrl: z.string(),
  at: z.string(),
  results: z.array(
    z.object({
      key: z.enum(["website", "meta", "google_business"]),
      channel: z.string(),
      state: z.enum(["verified", "not found", "queued"]),
      live: z.boolean(),
      note: z.string(),
    }),
  ),
}) satisfies z.ZodType<Report, unknown>;

async function call<T>(path: string, schema: z.ZodType<T, unknown>, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? null : JSON.stringify(body),
  });
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const error = (json as { error?: unknown } | null)?.error;
    throw new Error(typeof error === "string" ? error : `request failed (${res.status})`);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new Error("the answer came back in a shape this page does not know");
  return parsed.data;
}

export const getMode = () => call("/api/draft", modeSchema);
export const draft = (sentence: string) => call("/api/draft", draftSchema, { sentence });
export const publish = (text: string, broken: boolean) => call("/api/publish", publishedSchema, { text, broken });
export const verify = (token: string, text: string) => call("/api/verify", reportSchema, { token, text });
