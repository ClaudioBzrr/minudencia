import { useEffect, useRef, useState } from "react";
import { useI18n, type Locale } from "@/i18n";
import { brl, pct, usd } from "@/utils/format";

type CountUpFormat = "brl" | "signed" | "int" | "pct" | "usd";

const DURATION = 700;

function formatValue(value: number, format: CountUpFormat, locale: Locale): string {
  if (format === "int") {
    return Math.round(value).toLocaleString(locale === "en" ? "en-US" : "pt-BR");
  }
  if (format === "signed") {
    const sign = value < 0 ? "- " : "+ ";
    return `${sign}${brl(Math.abs(value))}`;
  }
  if (format === "pct") return pct(value);
  if (format === "usd") return usd(value);
  return brl(value);
}

/**
 * Animated numeric value for the stat grids. It counts from the previous value
 * to the new one, respects prefers-reduced-motion and keeps the final value in
 * a screen-reader-only node so assistive tech never reads an intermediate frame.
 */
export function CountUp({
  value,
  format,
  className,
  inline = false,
}: {
  value: number;
  format: CountUpFormat;
  className?: string;
  inline?: boolean;
}) {
  const { locale } = useI18n();
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [display, setDisplay] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reduced) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const from = current.current;
    const to = value;
    if (from === to) {
      setDisplay(to);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (to - from) * eased;
      current.current = next;
      setDisplay(next);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        current.current = to;
        setDisplay(to);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <span className={className} style={inline ? undefined : { display: "block" }}>
      <span aria-hidden="true">{formatValue(display, format, locale)}</span>
      <span className="sr-only">{formatValue(value, format, locale)}</span>
    </span>
  );
}
