import { describe, expect, it } from "vitest";
import { buildReport } from "../core/report.js";
import { channelStatus, STATUS_LABEL, STATUS_TONE } from "./status";

const at = "2026-12-13T18:00:00.000Z";
const good = buildReport({
  checkedUrl: "x",
  at,
  sighting: { kind: "fetched", found: true, signatureProblem: null },
});
const bad = buildReport({
  checkedUrl: "x",
  at,
  sighting: { kind: "fetched", found: false, signatureProblem: "signature does not match" },
});

describe("channel chips follow the loop", () => {
  it.each([
    ["drafted", true, "drafted"],
    ["drafted", false, "drafted"],
    ["discarded", true, "discarded"],
    ["publishing", true, "publishing"],
    ["publishing", false, "drafted"],
    ["verifying", true, "published"],
    ["verifying", false, "drafted"],
  ] as const)("%s, connected %s: %s", (step, connected, out) => {
    expect(channelStatus("website", step, { connected })).toBe(out);
  });

  it("a verified website reads verified, the others queued", () => {
    expect(channelStatus("website", "reported", { connected: true, report: good })).toBe("verified");
    expect(channelStatus("meta", "reported", { connected: false, report: good })).toBe("queued");
    expect(channelStatus("google_business", "reported", { connected: false, report: good })).toBe("queued");
  });

  it("a website whose words are missing reads failed silently", () => {
    expect(channelStatus("website", "reported", { connected: true, report: bad })).toBe("failed");
    expect(STATUS_LABEL.failed).toBe("Failed silently");
    expect(STATUS_TONE.failed).toBe("crit");
  });

  it("rows the page has not walked to yet still read checking", () => {
    expect(channelStatus("website", "reported", { connected: true, report: good, revealed: 0 })).toBe("checking");
    expect(channelStatus("website", "reported", { connected: true, report: good, revealed: 1 })).toBe("verified");
    expect(channelStatus("meta", "reported", { connected: false, report: good, revealed: 1 })).toBe("drafted");
    expect(channelStatus("meta", "reported", { connected: false, report: good, revealed: 2 })).toBe("queued");
  });

  it("queued is a warning, never a success", () => {
    expect(STATUS_TONE.queued).toBe("warn");
    expect(STATUS_LABEL.queued).toMatch(/not sent/);
  });
});
