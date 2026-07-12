"use client";

/**
 * Life Score gauge: a 270° SVG arc with the hero number in the middle.
 * Semantic color: bad < 40 ≤ warn < 70 ≤ good.
 */
export function LifeGauge({ score, size = 168 }: { score: number | null; size?: number }) {
  const value = score ?? 0;
  const color =
    score === null
      ? "var(--muted-foreground)"
      : value >= 70
        ? "var(--good)"
        : value >= 40
          ? "var(--warn)"
          : "var(--bad)";

  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const startAngle = 135; // degrees, clockwise from 12 o'clock = 0
  const sweep = 270;
  const circumference = 2 * Math.PI * r;
  const arcLen = (sweep / 360) * circumference;
  const filled = (Math.max(0, Math.min(100, value)) / 100) * arcLen;

  return (
    <div className="relative inline-flex" role="img" aria-label={`Life score ${score ?? "—"} out of 100`}>
      <svg width={size} height={size}>
        <g transform={`rotate(${startAngle} ${c} ${c})`}>
          <circle
            cx={c} cy={c} r={r} fill="none"
            stroke="var(--muted)" strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={`${arcLen} ${circumference}`}
          />
          <circle
            cx={c} cy={c} r={r} fill="none"
            stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
            style={{ transition: "stroke-dasharray 600ms ease" }}
          />
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-semibold tabular-nums tracking-tight">
          {score ?? "—"}
        </span>
        <span className="text-muted-foreground text-xs">Life Score</span>
      </div>
    </div>
  );
}
