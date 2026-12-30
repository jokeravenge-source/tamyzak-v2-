import type { CSSProperties } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import "./homeProgressMeter.css";

type Props = {
  value: number;
  max?: number;
  label: string;
  valueText?: string;
  tone?: "rank" | "streak" | "winter";
  className?: string;
};

/** A visual meter only. The confirmed amount and label never depend on animation. */
export default function HomeProgressMeter({ value, max = 100, label, valueText, tone = "rank", className = "" }: Props) {
  const reduceMotion = usePrefersReducedMotion();
  const limit = Number.isFinite(max) && max > 0 ? max : 100;
  const confirmed = Math.max(0, Math.min(limit, Number.isFinite(value) ? value : 0));
  return (
    <div className={`home-progress-meter ${className}`} data-progress-tone={tone}
      data-motion={reduceMotion ? "off" : "on"} role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={limit} aria-valuenow={confirmed} aria-valuetext={valueText}>
      <div className="home-progress-meter__fill" aria-hidden="true"
        style={{ "--home-progress": confirmed / limit } as CSSProperties} />
    </div>
  );
}
