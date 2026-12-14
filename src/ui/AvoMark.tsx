/**
 * Avo's mark, as in Tasti Desk (components/avo/avo-mark.tsx). Avo is Tasti's assistant, so
 * it wears the Tasti mark: the ring with the bite and the teal dot, always beside the word
 * "Avo". `enter` plays a calm entrance once: the ring settles in, then the dot drops into
 * the bite. While Avo works, the same mark comes alive as <TastiLoader />.
 */
import { MARK_DOT, MARK_PATH, MARK_VIEWBOX } from "./Logo";

export function AvoMark({
  size = 28,
  enter = false,
  badge = false,
  className = "",
}: {
  size?: number;
  enter?: boolean;
  /** The teal circle: ring in ink, dot in white. */
  badge?: boolean;
  className?: string;
}) {
  const motion = enter ? "tm-enter" : "";
  if (badge) {
    const inner = Math.round(size * 0.56);
    return (
      <span
        aria-hidden="true"
        className={`grid shrink-0 place-items-center rounded-full bg-accent ${className}`}
        style={{ width: size, height: size }}
      >
        <svg
          aria-hidden="true"
          viewBox={MARK_VIEWBOX}
          width={inner}
          height={inner}
          focusable="false"
          className={`overflow-visible ${motion}`}
        >
          <path className="tm-ring" d={MARK_PATH} fillRule="evenodd" style={{ fill: "var(--accent-ink)" }} />
          <circle className="tm-dot" {...MARK_DOT} fill="#fff" />
        </svg>
      </span>
    );
  }
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 overflow-visible ${motion} ${className}`}
    >
      <path className="tm-ring" d={MARK_PATH} fillRule="evenodd" style={{ fill: "var(--fg)" }} />
      <circle className="tm-dot" {...MARK_DOT} style={{ fill: "var(--accent)" }} />
    </svg>
  );
}
