/**
 * The verification pass, channel by channel. The report arrives whole from /api/verify;
 * the page walks through it one row at a time so the visitor can see what was checked,
 * in order, and what was not. Under reduced motion every row is shown at once.
 */
import { CHANNELS } from "../core/channels.js";
import { allVerified } from "../core/report.js";
import type { Report } from "../core/types.js";
import { Dot } from "../ui/Chip";
import { delay } from "../ui/motion";
import { TastiLoader } from "../ui/TastiLoader";
import { StatusChip } from "./Surfaces";
import { channelStatus, clock } from "./status";

export function Verification({ report, revealed }: { report: Report | null; revealed: number }) {
  const done = report !== null && revealed >= report.results.length;
  const ok = report !== null && allVerified(report);
  return (
    <section
      className="surface avo-fade overflow-hidden"
      aria-labelledby="verify-title"
      data-testid="verification"
      data-done={done}
      data-verified={done ? ok : undefined}
    >
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h3 id="verify-title" className="font-sans text-[13.5px] font-semibold tracking-normal">
          Checking where a customer would see it
        </h3>
        {report ? (
          <span className="num text-[11.5px] text-muted">checked at {clock(report.at)}</span>
        ) : (
          <span className="shimmer text-[12px] font-medium">fetching the page</span>
        )}
      </header>
      <ol className="divide-y divide-line">
        {CHANNELS.map((c, i) => {
          const row = report?.results.find((r) => r.key === c.key);
          const shown = report !== null && i < revealed;
          const status = channelStatus(c.key, "reported", {
            connected: c.connected,
            ...(report ? { report } : {}),
            revealed,
          });
          return (
            <li key={c.key} className="flex items-start gap-3 px-4 py-3" data-testid={`check-${c.key}`}>
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center">
                {shown ? (
                  <Dot tone={row?.state === "verified" ? "ok" : row?.state === "queued" ? "warn" : "crit"} />
                ) : (
                  <TastiLoader size={20} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="text-[14px] font-medium">{c.label}</p>
                  <StatusChip status={shown ? status : "checking"} />
                </div>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  {shown && row ? (
                    <span className="avo-fade" style={delay(0)}>
                      {row.note}
                    </span>
                  ) : c.connected ? (
                    "fetching the public page and reading the banner"
                  ) : (
                    "looking for a connector"
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {report && done ? (
        <p className="avo-fade border-t border-line px-4 py-3 text-[12.5px] text-muted" data-testid="checked-url">
          Fetched <span className="num break-all text-fg">{report.checkedUrl}</span> as any visitor would, and read the
          announcement slot.
        </p>
      ) : null}
    </section>
  );
}
