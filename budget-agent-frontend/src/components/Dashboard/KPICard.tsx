import React from 'react';

type KPICardColor = 'blue' | 'green' | 'red' | 'orange';

export interface KPICardProps {
  title: string;
  value: string;
  unit?: string;
  trend?: number | null;
  icon?: React.ReactNode;
  color?: KPICardColor;
}

const COLOR_MAP: Record<KPICardColor, string> = {
  blue: 'bg-blue-500/10 text-blue-500',
  green: 'bg-emerald-500/10 text-emerald-500',
  red: 'bg-red-500/10 text-red-500',
  orange: 'bg-amber-500/10 text-amber-500',
};

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  unit,
  trend,
  icon,
  color = 'blue',
}) => {
  const hasTrend = typeof trend === 'number';
  const isPositive = hasTrend ? trend! >= 0 : null;

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {icon && (
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg ${
                COLOR_MAP[color]
              }`}
            >
              {icon}
            </div>
          )}
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            {title}
          </p>
        </div>
        {hasTrend && (
          <div
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
              isPositive
                ? 'bg-emerald-500/10 text-emerald-500'
                : 'bg-red-500/10 text-red-500'
            }`}
          >
            <span>{isPositive ? '▲' : '▼'}</span>
            <span>{Math.abs(trend!).toFixed(1)}%</span>
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-1">
        <p className="text-2xl sm:text-3xl font-semibold text-foreground">
          {value}
        </p>
        {unit && (
          <span className="text-sm text-muted-foreground font-medium">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
};

