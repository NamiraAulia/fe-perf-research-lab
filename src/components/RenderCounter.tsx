import React, { useRef } from "react";

interface RenderCounterProps {
  label: string;
  className?: string;
}

/**
 * Counts how many times the host component has committed a render.
 * Uses a ref so incrementing the count never triggers an extra render.
 */
export function RenderCounter({ label, className = "" }: RenderCounterProps) {
  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  return (
    <span
      data-testid={`render-counter-${label}`}
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 bg-amber-500/15 px-2.5 py-0.5 font-mono text-xs tabular-nums text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-200 ${className}`}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400"
      />
      <span>{label}:</span>
      <strong className="font-semibold">{renderCountRef.current}x</strong>
    </span>
  );
}
