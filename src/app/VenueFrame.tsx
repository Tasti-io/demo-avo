/**
 * The venue's real public page, in a browser frame. This is the page the verifier fetches:
 * served by this demo's own function, with the banner rendered only from a valid signature.
 */
import { Dot } from "../ui/Chip";

export function VenueFrame({
  path,
  caption,
  tone,
}: {
  path: string;
  caption: string;
  tone: "neutral" | "ok" | "crit";
}) {
  return (
    <div className="surface overflow-hidden" data-testid="venue">
      <div className="flex items-center gap-1.5 border-b border-line px-3.5 py-2.5">
        <span className="mock-light" />
        <span className="mock-light" />
        <span className="mock-light" />
        <span className="num ml-2 min-w-0 flex-1 truncate rounded-md bg-surface-2 px-2.5 py-1 text-[11.5px] text-muted">
          harbourandco.example
        </span>
        <span className="hidden text-[11px] font-semibold uppercase tracking-[0.1em] text-muted sm:inline">
          the public page
        </span>
      </div>
      <iframe className="venue-frame" src={path} title="The venue's public page" />
      <p
        className="flex items-center gap-2 border-t border-line px-3.5 py-2.5 text-[12.5px] text-muted"
        aria-live="polite"
      >
        <Dot tone={tone} />
        <span data-testid="venue-caption">{caption}</span>
      </p>
    </div>
  );
}
