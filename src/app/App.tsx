import { Footer, Hero, TopBar } from "../ui/Frame";
import { delay } from "../ui/motion";
import { Avo } from "./Avo";
import { HowItWorks } from "./HowItWorks";

const SOURCE = "https://github.com/Tasti-io/demo-avo";

export function App() {
  return (
    <>
      <a
        href="#tool"
        className="sr-only z-50 rounded-lg bg-surface px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to Avo
      </a>
      <TopBar name="Avo" source={SOURCE} />
      <main id="top">
        <Hero
          kicker="Avo · a working demo"
          title={
            <>
              Say it once. <span className="text-accent-text">Know it arrived.</span>
            </>
          }
          lead="An owner has one thing to say and three places it has to be: the website, Instagram and Google, each in its own voice. Avo drafts all three, publishes only what you approve, then goes and looks at the live page before it tells you anything is done."
        />
        <section id="tool" aria-label="Avo" className="relative z-[1] mx-auto max-w-[1180px] scroll-mt-20 px-3 sm:px-5">
          <div className="card-float fade-up p-4 sm:p-7" style={delay(180)}>
            <Avo />
          </div>
        </section>
        <HowItWorks />
      </main>
      <Footer source={SOURCE}>
        <p className="mt-3 text-[14px] text-muted">
          Only the website banner is really published and checked here. Instagram and Google have no connector in this
          demo, so they are reported as queued, never as sent.
        </p>
      </Footer>
    </>
  );
}
