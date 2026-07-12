"use client";

/**
 * Correlation-matrix heatmap. Diverging encoding done by the book:
 * two hues (good for positive, bad for negative) around a neutral gray
 * midpoint, magnitude carried by opacity. Values are printed in the cells
 * (contrast relief), so identity is never color-alone.
 */
export function CorrelationMatrix({
  keys,
  labels,
  matrix,
}: {
  keys: string[];
  labels: Record<string, string>;
  matrix: Array<Array<number | null>>;
}) {
  const cellColor = (r: number | null) => {
    if (r === null) return "var(--muted)";
    if (Math.abs(r) < 0.05) return "color-mix(in oklab, var(--muted-foreground) 18%, transparent)";
    const hue = r > 0 ? "var(--good)" : "var(--bad)";
    const pct = Math.round(Math.min(1, Math.abs(r)) * 85 + 10);
    return `color-mix(in oklab, ${hue} ${pct}%, transparent)`;
  };

  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-[2px]">
        <thead>
          <tr>
            <th />
            {keys.map((k) => (
              <th
                key={k}
                className="text-muted-foreground max-w-16 truncate px-1 pb-1 text-left align-bottom text-[10px] font-medium"
                title={labels[k] ?? k}
              >
                <span className="block origin-bottom-left -rotate-45 whitespace-nowrap sm:rotate-0">
                  {labels[k] ?? k}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keys.map((rowKey, i) => (
            <tr key={rowKey}>
              <th
                className="text-muted-foreground max-w-28 truncate pr-2 text-right text-[10px] font-medium"
                title={labels[rowKey] ?? rowKey}
              >
                {labels[rowKey] ?? rowKey}
              </th>
              {keys.map((colKey, j) => {
                const r = matrix[i][j];
                return (
                  <td
                    key={colKey}
                    className="size-9 rounded-md text-center align-middle text-[10px] font-medium tabular-nums"
                    style={{ background: cellColor(r) }}
                    title={
                      r === null
                        ? `${labels[rowKey] ?? rowKey} × ${labels[colKey] ?? colKey}: not enough shared days`
                        : `${labels[rowKey] ?? rowKey} × ${labels[colKey] ?? colKey}: r=${r.toFixed(2)}`
                    }
                  >
                    {r === null ? "·" : i === j ? "" : r.toFixed(2).replace("0.", ".")}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="text-muted-foreground mt-2 flex items-center gap-3 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded" style={{ background: "var(--bad)" }} /> −1
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded"
            style={{ background: "color-mix(in oklab, var(--muted-foreground) 18%, transparent)" }}
          />{" "}
          0
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded" style={{ background: "var(--good)" }} /> +1
        </span>
        <span>· cells show Pearson r over shared days</span>
      </div>
    </div>
  );
}
