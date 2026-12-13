/**
 * The tool: say it once, read three drafts, approve, watch the check.
 *
 *   idle -> drafting -> drafted -> publishing -> verifying -> reported
 *                    \-> declined   \-> discarded
 *
 * A state machine, not a scripted animation. Every panel the visitor sees is the actual
 * response from the actual endpoint, including the failures, because a demo that plays a
 * recording of success is worth exactly as much as a tool that reports success without
 * checking. The only thing the page adds is pacing: a short floor while drafting, so the
 * loader is seen, and the report walked through one channel at a time.
 */
import { type FormEvent, type KeyboardEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { CHANNELS, MAX_SENTENCE } from "../core/channels.js";
import { allVerified } from "../core/report.js";
import type { ChannelKey, Drafted, Mode, Published, Report } from "../core/types.js";
import { GROUP } from "../harbour/group.js";
import { AvoMark } from "../ui/AvoMark";
import { Button } from "../ui/Button";
import { Dot } from "../ui/Chip";
import { ArrowUp } from "../ui/icons";
import { delay } from "../ui/motion";
import { TastiLoader } from "../ui/TastiLoader";
import { prefersReducedMotion } from "../ui/use-count-up";
import * as api from "./api";
import { Surfaces, SurfacesSkeleton } from "./Surfaces";
import { channelStatus, clock, type Step } from "./status";
import { VenueFrame } from "./VenueFrame";
import { Verification } from "./Verification";

export const SUGGESTIONS = [
  {
    label: "Closure",
    text: "closed saturday for a private event, back sunday at 8, the bread order still goes ahead so pickups are fine",
  },
  {
    label: "New hours",
    text: "open until 9pm on fridays from this week, kitchen stops at 8:30, the small plates menu runs all evening",
  },
  {
    label: "Something new",
    text: "the blueberry tart is back until the end of the month, same baker as last summer, only about forty a day",
  },
] as const;

type Phase =
  | { name: "idle" }
  | { name: "drafting"; sentence: string }
  | { name: "declined"; sentence: string }
  | { name: "error"; sentence: string; message: string; draft?: Drafted }
  | { name: "drafted" | "discarded"; sentence: string; draft: Drafted }
  | { name: "publishing"; sentence: string; draft: Drafted; broken: boolean }
  | { name: "verifying"; sentence: string; draft: Drafted; broken: boolean; published: Published }
  | { name: "reported"; sentence: string; draft: Drafted; broken: boolean; published: Published; report: Report };

/** Drafting from the prepared set answers in milliseconds; a short floor lets the loader be seen. */
const DRAFT_FLOOR_MS = 1100;
/** Pause between report rows, so the check reads as channel by channel. */
const ROW_MS = 650;

const wait = (ms: number) => new Promise((r) => setTimeout(r, prefersReducedMotion() ? 0 : ms));

function Said({ children }: { children: string }) {
  return (
    <div className="avo-fade flex justify-end">
      <p className="bubble max-w-[88%] rounded-[18px] rounded-br-md px-4 py-2.5 text-[15px] leading-[1.5]">
        {children}
      </p>
    </div>
  );
}

function Turn({ children, working = false }: { children: ReactNode; working?: boolean }) {
  return (
    <div className="avo-fade flex gap-3">
      <span className="mt-0.5 shrink-0">{working ? <TastiLoader size={26} /> : <AvoMark size={26} />}</span>
      <div className="min-w-0 flex-1">
        <p className="sr-only">Avo says</p>
        {children}
      </div>
    </div>
  );
}

const Line = ({ children, testId }: { children: ReactNode; testId?: string }) => (
  <p className="text-[15px] leading-[1.6] text-muted [&_b]:font-semibold [&_b]:text-fg" data-testid={testId}>
    {children}
  </p>
);

function Composer({
  value,
  setValue,
  onSend,
  busy,
  showSuggestions,
}: {
  value: string;
  setValue: (v: string) => void;
  onSend: () => void;
  busy: boolean;
  showSuggestions: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSend();
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend();
    }
  };
  const over = value.length > MAX_SENTENCE;
  return (
    <form onSubmit={submit} className="mt-5">
      {showSuggestions ? (
        <fieldset className="mb-3 flex flex-wrap gap-2">
          <legend className="sr-only">Examples to start from</legend>
          {SUGGESTIONS.map((s) => (
            <button
              key={s.label}
              type="button"
              className="suggestion rounded-full px-3 py-1.5 text-[13px] font-medium"
              onClick={() => {
                setValue(s.text);
                ref.current?.focus();
              }}
            >
              {s.label}
            </button>
          ))}
        </fieldset>
      ) : null}
      <div className="composer flex items-end gap-2 rounded-[22px] p-2 pl-4">
        <label htmlFor="sentence" className="sr-only">
          Tell Avo what you want announced
        </label>
        <textarea
          id="sentence"
          ref={ref}
          rows={2}
          maxLength={MAX_SENTENCE + 40}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          placeholder="closed saturday, private event, back sunday"
          className="min-h-[48px] flex-1 resize-none bg-transparent py-2 text-[15.5px] leading-[1.5] outline-none placeholder:text-muted"
          aria-describedby="sentence-count"
        />
        <button
          type="submit"
          aria-label="Ask Avo to draft it"
          title="Ask Avo to draft it"
          disabled={busy || !value.trim()}
          className="send grid size-10 shrink-0 place-items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowUp size={18} />
        </button>
      </div>
      <p id="sentence-count" className="mt-2 flex justify-between px-1 text-[12px] text-muted">
        <span>One sentence, the way you would say it out loud. Enter to send.</span>
        <span className={`num ${over ? "text-warn" : ""}`}>
          {value.length} / {MAX_SENTENCE}
        </span>
      </p>
    </form>
  );
}

function ModeBadge({ mode }: { mode: Mode | null }) {
  if (!mode) return <span className="skeleton inline-block h-5 w-28 rounded-full" aria-hidden="true" />;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-medium text-muted"
      data-testid="mode"
      data-live={mode.live}
    >
      <Dot tone={mode.live ? "ok" : "warn"} />
      {mode.live ? "Live drafting" : "Prepared drafts"}
    </span>
  );
}

export function Avo() {
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [value, setValue] = useState("");
  const [mode, setMode] = useState<Mode | null>(null);
  const [revealed, setRevealed] = useState(0);
  const run = useRef(0);
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .getMode()
      .then(setMode)
      .catch(() => setMode({ live: false, maxSentence: MAX_SENTENCE }));
  }, []);

  // Walk the report one channel at a time.
  useEffect(() => {
    if (phase.name !== "reported") return;
    const total = phase.report.results.length;
    if (prefersReducedMotion()) {
      setRevealed(total);
      return;
    }
    setRevealed(0);
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setRevealed(i);
      if (i >= total) clearInterval(t);
    }, ROW_MS);
    return () => clearInterval(t);
  }, [phase]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      const el = thread.current?.lastElementChild;
      el?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
    });
  }, []);

  const ask = useCallback(async () => {
    const sentence = value.trim();
    if (!sentence) return;
    const id = ++run.current;
    setPhase({ name: "drafting", sentence });
    setValue("");
    scrollToEnd();
    try {
      const [result] = await Promise.all([api.draft(sentence), wait(DRAFT_FLOOR_MS)]);
      if (id !== run.current) return;
      setPhase("declined" in result ? { name: "declined", sentence } : { name: "drafted", sentence, draft: result });
    } catch (err) {
      if (id !== run.current) return;
      setPhase({ name: "error", sentence, message: err instanceof Error ? err.message : "unknown error" });
    }
    scrollToEnd();
  }, [value, scrollToEnd]);

  const approve = useCallback(
    async (broken: boolean) => {
      if (phase.name !== "drafted") return;
      const { sentence, draft } = phase;
      const id = ++run.current;
      const text = draft.channels.website;
      setRevealed(0);
      setPhase({ name: "publishing", sentence, draft, broken });
      try {
        const [published] = await Promise.all([api.publish(text, broken), wait(500)]);
        if (id !== run.current) return;
        setPhase({ name: "verifying", sentence, draft, broken, published });
        scrollToEnd();
        const [report] = await Promise.all([api.verify(published.token, text), wait(900)]);
        if (id !== run.current) return;
        setPhase({ name: "reported", sentence, draft, broken, published, report });
      } catch (err) {
        if (id !== run.current) return;
        setPhase({ name: "error", sentence, draft, message: err instanceof Error ? err.message : "unknown error" });
      }
      scrollToEnd();
    },
    [phase, scrollToEnd],
  );

  const busy = phase.name === "drafting" || phase.name === "publishing" || phase.name === "verifying";
  const draft = "draft" in phase ? phase.draft : undefined;
  const step: Step | null =
    phase.name === "drafted" ||
    phase.name === "discarded" ||
    phase.name === "publishing" ||
    phase.name === "verifying" ||
    phase.name === "reported"
      ? phase.name
      : phase.name === "error" && draft
        ? "drafted"
        : null;
  const report = phase.name === "reported" ? phase.report : undefined;
  const statusOf = (key: ChannelKey) =>
    channelStatus(key, step ?? "drafted", {
      connected: CHANNELS.find((c) => c.key === key)?.connected ?? false,
      ...(report ? { report } : {}),
      revealed,
    });

  const reportDone = report !== undefined && revealed >= report.results.length;
  const verified = report !== undefined && allVerified(report);

  const venue =
    "published" in phase
      ? {
          path: phase.published.venuePath,
          caption: phase.broken
            ? "published with a corrupted signature, so the page refuses it"
            : "the banner above is rendered from the approved announcement",
          tone: (phase.broken ? "crit" : "ok") as "crit" | "ok",
        }
      : { path: "/venue", caption: "no announcement published yet", tone: "neutral" as const };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)] lg:gap-8">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AvoMark size={30} enter />
            <div className="leading-tight">
              <p className="font-display text-[20px] font-bold tracking-[-0.03em]">Avo</p>
              <p className="text-[12.5px] text-muted">writing for {GROUP.name}</p>
            </div>
          </div>
          <ModeBadge mode={mode} />
        </div>

        <div ref={thread} className="mt-5 space-y-5" aria-live="polite" data-testid="thread" data-phase={phase.name}>
          {phase.name === "idle" ? (
            <div className="empty rounded-2xl px-5 py-7 text-center sm:px-8">
              <p className="font-display text-[24px] font-bold tracking-[-0.03em]">Say it once.</p>
              <p className="mx-auto mt-2 max-w-[44ch] text-[14.5px] leading-[1.6] text-muted">
                Avo writes it for the website, Instagram and Google, each the way that channel reads. Nothing goes
                anywhere until you approve, and nothing is called done until it has been checked on the live page.
              </p>
            </div>
          ) : (
            <Said>{phase.sentence}</Said>
          )}

          {phase.name === "drafting" ? (
            <Turn working>
              <div className="flex min-h-[26px] items-center" aria-busy="true">
                <p className="shimmer text-[15px] font-medium" role="status">
                  Writing it three ways
                </p>
              </div>
              <div className="mt-4">
                <SurfacesSkeleton />
              </div>
            </Turn>
          ) : null}

          {phase.name === "declined" ? (
            <Turn>
              <div data-testid="declined" className="space-y-2">
                <Line>
                  <b>I cannot put that on a sign.</b>
                </Line>
                <Line>
                  I take one sentence from the owner and write it for three channels. I am not a chat, I cannot see your
                  sales, and I will not announce something the owner did not say. Tell me what you want customers to
                  read.
                </Line>
              </div>
            </Turn>
          ) : null}

          {draft && step ? (
            <Turn>
              <div data-testid="drafts" data-source={draft.source} data-kind={draft.kind}>
                <Line>
                  Three drafts, read as <b>{draft.kind}</b>.{" "}
                  {draft.source === "prepared"
                    ? "These are prepared examples, not written for your sentence."
                    : "Nothing has been published."}
                </Line>
                {draft.notice ? (
                  <p
                    role="status"
                    className="mt-3 flex gap-2.5 rounded-xl bg-surface-2 px-3.5 py-2.5 text-[13px] leading-[1.5] text-muted"
                    data-testid="notice"
                  >
                    <span className="mt-[6px]">
                      <Dot tone="warn" />
                    </span>
                    <span>{draft.notice}</span>
                  </p>
                ) : null}
                <div className="mt-4">
                  <Surfaces drafts={draft.channels} status={statusOf} />
                </div>

                {phase.name === "drafted" ? (
                  <div className="avo-fade mt-4" style={delay(200)}>
                    <Line>Nothing leaves this page until you approve it.</Line>
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <Button variant="primary" onClick={() => void approve(false)}>
                        Approve and publish
                      </Button>
                      <Button
                        variant="default"
                        onClick={() => setPhase({ name: "discarded", sentence: phase.sentence, draft })}
                      >
                        Discard
                      </Button>
                      <button
                        type="button"
                        className="break-link px-1 text-[13px] text-muted underline underline-offset-[3px]"
                        onClick={() => void approve(true)}
                      >
                        approve, but break the handoff
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </Turn>
          ) : null}

          {phase.name === "discarded" ? (
            <Turn>
              <Line testId="discarded">Discarded. Nothing was sent anywhere.</Line>
            </Turn>
          ) : null}

          {phase.name === "publishing" ? (
            <Turn working>
              <div className="flex min-h-[26px] items-center">
                <p className="shimmer text-[15px] font-medium" role="status">
                  Signing the banner and publishing it{phase.broken ? ", with the handoff broken on purpose" : ""}
                </p>
              </div>
            </Turn>
          ) : null}

          {phase.name === "verifying" || phase.name === "reported" ? (
            <Turn>
              <Line>
                Published to the website banner{phase.broken ? ", with the handoff broken on purpose" : ""}. Checking
                the page now.
              </Line>
              <div className="mt-3">
                <Verification report={report ?? null} revealed={revealed} />
              </div>
            </Turn>
          ) : null}

          {report && reportDone ? (
            <Turn>
              <div className="space-y-2" data-testid="summary" data-verified={verified}>
                {verified ? (
                  <Line>
                    I fetched <b>{report.checkedUrl}</b> and the words are on the page. Checked at{" "}
                    <b className="num">{clock(report.at)}</b>.
                  </Line>
                ) : (
                  <Line>
                    I fetched <b>{report.checkedUrl}</b> and my own words are <b>not on it</b>. I am not telling you
                    this is done. Checked at <b className="num">{clock(report.at)}</b>.
                  </Line>
                )}
                <Line>
                  {verified
                    ? "Two channels are queued rather than sent, because this demo has no connector to them. Saying sent would be the thing this is built against."
                    : "This is the failure on purpose. The same report would arrive if a real handoff failed, instead of a green tick."}
                </Line>
              </div>
            </Turn>
          ) : null}

          {phase.name === "error" ? (
            <Turn>
              <p role="alert" className="flex gap-2.5 text-[15px] leading-[1.6] text-muted">
                <span className="mt-[9px]">
                  <Dot tone="crit" />
                </span>
                <span>That did not work: {phase.message}. Try again in a moment.</span>
              </p>
            </Turn>
          ) : null}
        </div>

        <Composer
          value={value}
          setValue={setValue}
          onSend={() => void ask()}
          busy={busy}
          showSuggestions={phase.name === "idle" || phase.name === "declined"}
        />
      </div>

      <aside className="venue-aside min-w-0 lg:sticky lg:top-24 lg:self-start" aria-label="The venue's public page">
        <VenueFrame path={venue.path} caption={venue.caption} tone={venue.tone} />
        <p className="mt-3 px-1 text-[12.5px] leading-[1.55] text-muted">
          A real page, served by this demo. The banner appears only for a valid signature, which is what lets the check
          come back negative.
        </p>
      </aside>
    </div>
  );
}
