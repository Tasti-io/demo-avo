/**
 * "How it works": the loop as a numbered diagram, the one rule, the guards, and the
 * plain-words account of what is real on this page and what is not.
 */
import { Card } from "../ui/Card";
import { Dot } from "../ui/Chip";
import { delay, vars } from "../ui/motion";

const STEPS = [
  {
    title: "Say it once",
    who: "owner",
    text: "One sentence, the way it would be said out loud at the pass.",
    file: "src/app/Avo.tsx",
  },
  {
    title: "Draft",
    who: "model",
    text: "Claude writes it three ways: a banner notice, a note to followers, a factual record.",
    file: "server/anthropic.ts",
  },
  {
    title: "Approve",
    who: "owner",
    text: "Nothing leaves the page until a person says yes. That is the product, not a demo shortcut.",
    file: "api/publish.ts",
  },
  {
    title: "Sign and publish",
    who: "code",
    text: "The approved banner is signed with an HMAC. The venue page shows it only if the signature holds.",
    file: "server/sign.ts",
  },
  {
    title: "Go and look",
    who: "code",
    text: "The agent fetches the public page like any visitor and reads the announcement slot.",
    file: "api/verify.ts",
  },
  {
    title: "Report",
    who: "code",
    text: "Verified, failed silently, or queued and not sent, with the time it looked.",
    file: "src/core/report.ts",
  },
] as const;

const GUARDS = [
  [
    "A provider spend cap",
    "on the Anthropic workspace the key belongs to. The provider enforces it, so code cannot bypass it.",
  ],
  ["A kill switch", "DEMO_LIVE_DRAFTS=false serves prepared drafts instead, and the page says so."],
  ["Short in, short out", "280 characters in, 700 tokens out, and each draft trimmed to its channel."],
  ["A rate limit", "8 drafts an hour per address and 300 a day per instance."],
  ["A fixed refusal", "anything that is not an announcement gets the same reply, never the model's own prose."],
  ["A fallback through the same loop", "prepared drafts are signed, published and verified exactly like live ones."],
] as const;

const SOURCE = "https://github.com/Tasti-io/demo-avo/blob/main/";

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-[1180px] scroll-mt-20 px-5 pt-28" aria-labelledby="how-title">
      <p className="kicker">How it works</p>
      <h2 id="how-title" className="display mt-4 max-w-[18ch] text-[clamp(32px,4.6vw,54px)]">
        One model call. Then it goes and looks.
      </h2>
      <p className="lead mt-5 max-w-[62ch] text-[17px] leading-[1.6]">
        Writing one announcement four ways takes twenty minutes, and the twenty minutes is not the real cost. The real
        cost is that one of the four quietly does not happen, and nobody finds out until a customer turns up on a day
        the room is closed.
      </p>

      <ol className="pipeline mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6" style={vars({ "--gap": "16px" })}>
        {STEPS.map((s, i) => (
          <li key={s.title} className="pipe-step card fade-up flex flex-col p-5" style={delay(i * 60)}>
            <span className="flex items-center justify-between">
              <span
                className={`num grid size-[38px] place-items-center rounded-full text-[14px] font-semibold ${
                  s.who === "model"
                    ? "bg-fg text-bg"
                    : s.who === "owner"
                      ? "bg-surface-2 text-fg"
                      : "bg-accent-soft text-accent-text"
                }`}
              >
                {i + 1}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{s.who}</span>
            </span>
            <h3 className="mt-4 text-[19px] font-bold">{s.title}</h3>
            <p className="mt-1.5 text-[13.5px] leading-[1.55] text-muted">{s.text}</p>
            <a
              href={`${SOURCE}${s.file}`}
              className="num mt-auto pt-4 text-[11px] break-all text-accent-text hover:underline"
            >
              {s.file}
            </a>
          </li>
        ))}
      </ol>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card className="relative overflow-hidden p-7">
          <p className="kicker">The one rule</p>
          <p className="display mt-4 text-[clamp(28px,3.4vw,40px)]">
            The model drafts. <span className="text-accent-text">Code publishes, and code checks.</span>
          </p>
          <p className="mt-4 text-[14.5px] leading-[1.6] text-muted">
            Nothing is reported as done until it has been checked where a customer would see it. If a model told you it
            had verified something, you would have to go and look yourself, and then it has saved you nothing. Here the
            check is a signature, an HTTP request and a search for a string, and the page lets you make it fail.
          </p>
        </Card>
        <Card className="p-7">
          <p className="kicker">Guards, strongest first</p>
          <ul className="mt-4 space-y-3">
            {GUARDS.map(([title, text]) => (
              <li key={title} className="flex gap-3 text-[14.5px] leading-[1.55]">
                <span className="mt-[7px]">
                  <Dot tone="accent" />
                </span>
                <span className="text-muted">
                  <b className="font-semibold text-fg">{title}</b> {text}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-16 grid gap-x-12 gap-y-10 md:grid-cols-2">
        <article>
          <h3 className="text-[22px] font-bold">The step most tools skip</h3>
          <p className="mt-3 text-[15px] leading-[1.65] text-muted">
            Publishing is handing something off, and almost every tool marks the job done at that moment. Here, after
            you approve, the agent fetches the public page over the network and looks for the exact words it put there.
            That is worth nothing unless the check can come back negative, so the page lets you force it:{" "}
            <b className="font-semibold text-fg">approve, but break the handoff</b> signs the banner with a corrupted
            signature, the page refuses it, and the agent reports that it looked and did not find its own words.
          </p>
        </article>
        <article>
          <h3 className="text-[22px] font-bold">What is real here, and what is not</h3>
          <p className="mt-3 text-[15px] leading-[1.65] text-muted">
            The website channel is real: the page is served by this demo, the banner is rendered only against a valid
            signature, and the verification is a genuine request. Instagram and Google Business are reported as{" "}
            <b className="font-semibold text-fg">queued</b>, not sent, because this demo has no connector to either. The
            venue, Harbour &amp; Co, is invented, so no real restaurant has words put in its mouth.
          </p>
        </article>
        <article>
          <h3 className="text-[22px] font-bold">What Avo is not</h3>
          <p className="mt-3 text-[15px] leading-[1.65] text-muted">
            It is not a chat. Ask it for yesterday&rsquo;s sales and it will tell you it cannot put that on a sign. It
            will not announce something the owner did not say: no invented offer, reason or date. That refusal is the
            same mechanism that stops it quietly improving your words on a day you needed them exact.
          </p>
        </article>
        <article>
          <h3 className="text-[22px] font-bold">The shape is what carries over</h3>
          <p className="mt-3 text-[15px] leading-[1.65] text-muted">
            You say it once, a draft comes back, you approve, the work happens, it gets checked, and you are told when
            it was checked. Changing a price across the POS and three delivery apps has the same shape, and so does
            chasing a supplier credit. That loop is how{" "}
            <a className="font-medium text-accent-text hover:underline" href="https://desk.tasti.io">
              Tasti Desk
            </a>{" "}
            works. Which handoff in your week fails, and how do you find out? Write to{" "}
            <a className="font-medium text-accent-text hover:underline" href="mailto:yuriy@tasti.io?subject=Avo">
              yuriy@tasti.io
            </a>
            . Built in Vancouver by Yuriy Romanyuk, who ran restaurant operations before building software for them.
          </p>
        </article>
      </div>
    </section>
  );
}
