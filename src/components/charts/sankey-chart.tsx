"use client";

import { ResponsiveSankey } from "@nivo/sankey";

import { formatINR } from "@/lib/utils";

export type SankeyData = {
  nodes: Array<{ id: string }>;
  links: Array<{ source: string; target: string; value: number }>;
};

/**
 * Money flow: income → buckets → categories (Nivo — pinned to calendar +
 * Sankey only). Concrete hexes because Nivo mixes colors internally.
 */
const NODE_COLORS = [
  "#3967df", "#00935d", "#b97600", "#d73337", "#8c6ebd",
  "#5aa7d1", "#4fb286", "#e0b04c", "#d1666f", "#a06cd5",
];

export function SankeyChart({ data, height = 320 }: { data: SankeyData; height?: number }) {
  if (data.links.length === 0) {
    return (
      <p className="text-muted-foreground py-8 text-center text-sm">
        No money flow this month yet.
      </p>
    );
  }
  return (
    <div style={{ height }}>
      <ResponsiveSankey
        data={data}
        margin={{ top: 8, right: 8, bottom: 8, left: 8 }}
        colors={NODE_COLORS}
        nodeThickness={12}
        nodeSpacing={16}
        nodeBorderRadius={3}
        linkOpacity={0.35}
        linkHoverOpacity={0.6}
        labelPadding={12}
        valueFormat={(v) => formatINR(Number(v))}
        theme={{
          text: { fill: "var(--foreground)", fontSize: 11 },
          tooltip: {
            container: {
              background: "var(--popover)",
              color: "var(--popover-foreground)",
              fontSize: 12,
              borderRadius: 8,
              border: "1px solid var(--border)",
            },
          },
        }}
      />
    </div>
  );
}
