import React from 'react';

export interface MiniChartPoint {
  date: string;
  value: number;
}

interface MiniChartProps {
  data: MiniChartPoint[];
  title: string;
}

export const MiniChart: React.FC<MiniChartProps> = ({ data, title }) => {
  if (!data || data.length < 2) {
    return (
      <section className="rounded-2xl border border-border bg-card shadow-sm p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
          <span>📈 {title}</span>
        </h2>
        <p className="text-xs text-muted-foreground">
          Pas encore assez de données pour afficher un graphique.
        </p>
      </section>
    );
  }

  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const width = 260;
  const height = 120;
  const padding = 10;

  const points = data
    .map((d, i) => {
      const x =
        padding + (i / (data.length - 1 || 1)) * (width - padding * 2);
      const y =
        padding +
        (1 - (d.value - min) / range) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(' ');

  const firstX = padding;
  const lastX = padding + (width - padding * 2);
  const areaPath = `M ${firstX},${height} L ${points} L ${lastX},${height} Z`;

  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm p-4 sm:p-5">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <span>📈 {title}</span>
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {data.length} jours
        </span>
      </div>
      <div className="mt-1">
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="overflow-visible"
        >
          <defs>
            <linearGradient id="miniChartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(59,130,246,0.20)" />
              <stop offset="100%" stopColor="rgba(59,130,246,0.02)" />
            </linearGradient>
          </defs>

          {/* Baseline */}
          <line
            x1={padding}
            y1={height - padding}
            x2={width - padding}
            y2={height - padding}
            stroke="rgba(148,163,184,0.4)"
            strokeWidth={0.5}
          />

          {/* Area */}
          <path d={areaPath} fill="url(#miniChartFill)" />

          {/* Line */}
          <polyline
            points={points}
            fill="none"
            stroke="#3B82F6"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </section>
  );
};

