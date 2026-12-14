/**
 * Where the verifier is allowed to look.
 *
 * The verifier fetches "this demo's own venue page", and works out the address from the
 * request it was given. Left alone, that makes it a fetch-anything service for whoever
 * sets a Host header. So the address is built from parts this code controls (the path
 * and the query are fixed) and the host has to be one this demo is actually served from.
 */

/** Hosts the demo runs on: local development, its own domain, and Vercel preview deployments. */
export function isOwnHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  if (!/^[a-z0-9.:[\]-]+$/.test(h)) return false;
  const name = h.startsWith("[") ? h.slice(0, h.indexOf("]") + 1) : (h.split(":")[0] ?? "");
  const port = h.slice(name.length);
  if (port !== "" && !/^:\d{1,5}$/.test(port)) return false;
  if (name === "localhost" || name === "127.0.0.1" || name === "[::1]") return true;
  return name === "avo.tasti.io" || /^[a-z0-9-]+\.vercel\.app$/.test(name);
}

/** The scheme the visitor used: the first value of x-forwarded-proto, or the request's own. */
export function schemeOf(forwardedProto: string | null, fallback: string): "http" | "https" {
  const p = (forwardedProto ?? "").split(",")[0]?.trim().toLowerCase() || fallback.replace(/:$/, "");
  return p === "https" ? "https" : "http";
}

/** The venue page that should carry this announcement. */
export function venueUrl(scheme: "http" | "https", host: string, token: string): string {
  return `${scheme}://${host}/venue?a=${encodeURIComponent(token)}`;
}

/** The same address with the signed announcement left off, for showing on the page. */
export const withoutToken = (url: string): string => url.replace(/\?a=.*$/, "");
