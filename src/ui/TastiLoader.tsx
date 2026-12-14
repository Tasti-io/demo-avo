/**
 * The Tasti loader, as in Tasti Desk (components/ui/tasti-loader.tsx): the mark comes alive.
 * The teal dot leaves the bite and travels the ring's outer orbit (slow out of the bite,
 * fast across the bottom, slow back in) with a short comet trail; the ring breathes with
 * it. CSS does the loop (loader.css), transform and opacity only. Under reduced motion it
 * is a still mark.
 *
 * This is Avo's "working" state. Avo wears the Tasti mark; it has no mascot.
 */
import { useId } from "react";
import { MARK_PATH } from "./Logo";

// The ring's centre and the dot's home in the mark's own units (MARK_VIEWBOX "116 110 276 276").
const C = 249.5;
const HOME = { x: 363.93 - C, y: 141.28 - C, r: 24.6 };
const TRAIL = 8;

export function TastiLoader({
  size = 40,
  label,
  className = "",
}: {
  size?: number;
  /** Read out by screen readers; without it the loader is decorative. */
  label?: string;
  className?: string;
}) {
  const glow = `tl-glow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <span
      className={`tl tl-in relative inline-grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size }}
    >
      {label ? (
        <span role="status" className="sr-only">
          {label}
        </span>
      ) : null}
      <svg
        aria-hidden="true"
        viewBox="-196 -196 392 392"
        width={size}
        height={size}
        focusable="false"
        className="tl-mark overflow-visible"
      >
        <defs>
          <radialGradient id={glow}>
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.34" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="tl-ring">
          <path d={MARK_PATH} fillRule="evenodd" transform={`translate(${-C} ${-C})`} style={{ fill: "var(--fg)" }} />
        </g>
        {Array.from({ length: TRAIL }, (_, k) => TRAIL - k).map((i) => (
          <g key={i} className="tl-orbit tl-ghost" style={{ animationDelay: `${i * 18}ms` }}>
            <circle
              cx={HOME.x}
              cy={HOME.y}
              r={HOME.r * (1 - 0.085 * i)}
              opacity={0.42 * (1 - (i - 1) / TRAIL)}
              style={{ fill: "var(--accent)" }}
            />
          </g>
        ))}
        <g className="tl-orbit">
          <circle cx={HOME.x} cy={HOME.y} r={HOME.r * 2.6} fill={`url(#${glow})`} />
          <circle cx={HOME.x} cy={HOME.y} r={HOME.r} style={{ fill: "var(--accent)" }} />
        </g>
      </svg>
    </span>
  );
}
