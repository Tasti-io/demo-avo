import { describe, expect, it } from "vitest";
import { isOwnHost, schemeOf, venueUrl, withoutToken } from "./origin.js";

describe("the verifier only looks at this demo's own page", () => {
  it.each([
    "localhost",
    "localhost:4173",
    "127.0.0.1:3020",
    "[::1]:3020",
    "avo.tasti.io",
    "AVO.TASTI.IO",
    "avo.tasti.io:443",
    "tasti-demo-avo-git-v2-tasti.vercel.app",
    "tasti-demo-avo.vercel.app",
  ])("%s is allowed", (host) => {
    expect(isOwnHost(host)).toBe(true);
  });

  it.each([
    "",
    "example.com",
    "evil.tasti.io",
    "avo.tasti.io.evil.com",
    "localhost.evil.com",
    "evil.com@avo.tasti.io",
    "avo.tasti.io@evil.com",
    "avo.tasti.io/evil",
    "a.b.vercel.app",
    "vercel.app",
    "169.254.169.254",
    "10.0.0.1",
    "localhost:abc",
    "localhost:80:80",
    "avo.tasti.io\\evil",
    "avo.tasti.io evil",
  ])("%j is refused", (host) => {
    expect(isOwnHost(host)).toBe(false);
  });
});

describe("schemeOf", () => {
  it.each([
    [null, "http:", "http"],
    [null, "https:", "https"],
    ["https", "http:", "https"],
    ["https,http", "http:", "https"],
    ["HTTP", "https:", "http"],
    ["gopher", "http:", "http"],
    ["", "https:", "https"],
  ] as const)("forwarded %j with %s is %s", (fwd, fallback, out) => {
    expect(schemeOf(fwd, fallback)).toBe(out);
  });
});

describe("venueUrl", () => {
  it("fixes the path and encodes the token", () => {
    expect(venueUrl("https", "avo.tasti.io", "a+b/c=.d")).toBe("https://avo.tasti.io/venue?a=a%2Bb%2Fc%3D.d");
  });
  it("shows the address without the token", () => {
    expect(withoutToken("https://avo.tasti.io/venue?a=abc.def")).toBe("https://avo.tasti.io/venue");
  });
});
