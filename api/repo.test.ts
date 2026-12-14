/**
 * Claims the README and the page make about the code itself, checked by reading it, so
 * they cannot quietly go stale.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");
const sources = (dir: string) =>
  readdirSync(path.join(root, dir), { recursive: true })
    .map(String)
    .filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))
    .map((f) => path.join(dir, f));

const server = ["api/draft.ts", "api/publish.ts", "api/venue.ts", "api/verify.ts", ...sources("server")];
const EM = String.fromCharCode(0x2014);

describe("the one rule: the model drafts, code publishes and checks", () => {
  const all = [...server, ...sources("src")];

  it("exactly one file talks to the model", () => {
    const callers = all.filter((f) => read(f).includes("api.anthropic.com"));
    expect(callers).toEqual(["server/anthropic.ts"]);
  });

  it("publishing and verifying never import the model call", () => {
    for (const f of ["api/publish.ts", "api/verify.ts", "api/venue.ts", "server/sign.ts", "server/venue.ts"]) {
      expect(read(f)).not.toMatch(/anthropic/);
    }
  });

  it("the venue page decides on the signature, not on the URL alone", () => {
    expect(read("server/venue.ts")).toMatch(/signer\.verify\(token\)/);
  });
});

describe("the dependency rule", () => {
  const core = sources("src/core");

  it("the core has no clock, no network, no environment and no randomness", () => {
    const src = core.map(read).join("\n");
    expect(src).not.toMatch(/Date\.now|new Date\(|fetch\(|process\.env|Math\.random|node:/);
  });

  it("the core imports nothing but itself and the Harbour data", () => {
    for (const f of core) {
      for (const [, spec] of read(f).matchAll(/from "([^"]+)"/g)) {
        expect(spec, `${f} imports ${spec}`).toMatch(/^\.\/|^\.\.\/harbour\//);
      }
    }
  });

  it("code that runs in a function imports with explicit .js extensions", () => {
    for (const f of [...server, ...sources("src/core")]) {
      for (const [, spec] of read(f).matchAll(/from "(\.[^"]+)"/g)) {
        expect(spec, `${f} imports ${spec}`).toMatch(/\.js$/);
      }
    }
  });
});

describe("nothing is kept", () => {
  const src = server.map(read).join("\n");

  it("no file writes", () => {
    expect(src).not.toMatch(/writeFile|createWriteStream|appendFile|node:fs|from "fs"/);
  });
  it("no database or storage client", () => {
    expect(src).not.toMatch(/supabase|@vercel\/(blob|kv|postgres)|redis|mongodb|pg"/i);
  });
  it("no logging of what visitors typed", () => {
    expect(src).not.toMatch(/console\.(log|info|warn|error|debug)/);
  });
});

describe("the words", () => {
  const page = [read("index.html"), ...sources("src/app").map(read), ...sources("src/ui").map(read)].join("\n");

  it("no em dashes on the page", () => expect(page.includes(EM)).toBe(false));
  it("no em dashes in anything the API can say", () => expect(server.map(read).join("\n").includes(EM)).toBe(false));
  it("no em dashes in the README", () => expect(read("README.md").includes(EM)).toBe(false));
  it("no em dashes in the architecture notes", () => expect(read("docs/architecture.md").includes(EM)).toBe(false));
  it("the page names the invented group", () => expect(page).toMatch(/Harbour (&amp;|&) Co/));
  it("the page says unconnected channels are queued, not sent", () => expect(page).toMatch(/queued/));
  it("the demo page is not hidden from search", () => expect(read("index.html")).not.toMatch(/noindex/));
});

describe("the vendored data", () => {
  it("carries its version stamp", () => {
    expect(read("src/harbour/VERSION").trim()).toMatch(/^[0-9a-f]{16}$/);
  });
  it("every vendored file says where it comes from", () => {
    for (const f of sources("src/harbour"))
      expect(read(f)).toMatch(/^\/\/ Vendored from github.com\/Tasti-io\/harbour-data/);
  });
});
