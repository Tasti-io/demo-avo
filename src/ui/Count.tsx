import { useCountUp } from "./use-count-up";

/** A whole number that counts up on arrival. In mono with tabular figures. */
export function Count({ value, className = "" }: { value: number; className?: string }) {
  const shown = useCountUp(value, true);
  return <span className={`num ${className}`}>{Math.round(shown)}</span>;
}
