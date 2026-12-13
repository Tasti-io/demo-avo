/**
 * The venue page, served: the banner appears only when the signed announcement verifies.
 * That is what lets the verification step come back negative when it should. A page that
 * printed whatever arrived in the URL would make the agent's report meaningless.
 */
import { renderVenuePage } from "../src/core/venue-page.js";
import type { Signer } from "./sign.js";

export function renderVenue(token: unknown, signer: Signer): string {
  const result = signer.verify(token);
  return renderVenuePage({ banner: result.ok ? result.payload.text : null });
}
