import React, { useState } from 'react';
import { clsx } from 'clsx';

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  actions,
  children,
  footer,
  className,
}) => (
  <div
    className={clsx(
      'mb-card-glow bg-surface rounded-card border border-line p-5 flex flex-col gap-4 transition-colors duration-150',
      className
    )}
  >
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
      <div>
        <h2 className="text-card-title text-ink">{title}</h2>
        {subtitle && <p className="text-label-md text-ink-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>

    <div className="flex-1 min-w-0">{children}</div>

    {footer && <div className="pt-3 border-t border-line">{footer}</div>}
  </div>
);

/* ──────────────────────────────────────────────────────────
   Smooth Dual-Series Area/Line SVG Chart (zero extra deps)
────────────────────────────────────────────────────────── */
export interface AreaLinePoint {
  label: string;
  primary: number;
  secondary?: number;
}

export interface AreaLineChartProps {
  data: AreaLinePoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  formatValue?: (val: number) => string;
  height?: number;
  emptyMessage?: string;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export const AreaLineChart: React.FC<AreaLineChartProps> = ({
  data,
  primaryLabel = 'Sales',
  secondaryLabel = 'Purchases',
  formatValue = (v) => v.toLocaleString('en-IN'),
  height = 220,
  emptyMessage = 'No data available for the selected period.',
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center rounded-lg bg-surface-subtle border border-dashed border-line text-label-md text-ink-muted"
      >
        {emptyMessage}
      </div>
    );
  }

  const width = 640;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.primary || 0, d.secondary || 0))
  ) * 1.12;

  const toX = (i: number) =>
    data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
  const toY = (v: number) => padT + innerH - (Math.max(0, v) / maxVal) * innerH;

  const primaryPts = data.map((d, i) => ({ x: toX(i), y: toY(d.primary || 0) }));
  const secondaryPts = data.some((d) => d.secondary !== undefined)
    ? data.map((d, i) => ({ x: toX(i), y: toY(d.secondary || 0) }))
    : [];

  const primaryLine = buildSmoothPath(primaryPts);
  const primaryArea =
    primaryPts.length > 0
      ? `${primaryLine} L ${primaryPts[primaryPts.length - 1].x} ${padT + innerH} L ${primaryPts[0].x} ${padT + innerH} Z`
      : '';
  const secondaryLine = secondaryPts.length > 0 ? buildSmoothPath(secondaryPts) : '';

  const gridRows = 4;

  return (
    <div className="w-full">
      <div className="relative w-full" style={{ height }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
          role="img"
          aria-label={`${primaryLabel} comparison chart`}
        >
          {/* Subtle horizontal gridlines */}
          {Array.from({ length: gridRows + 1 }).map((_, idx) => {
            const y = padT + (idx / gridRows) * innerH;
            return (
              <line
                key={idx}
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--mb-chart-grid)"
                strokeWidth="1"
              />
            );
          })}

          {/* Primary soft lime area */}
          {primaryArea && <path d={primaryArea} fill="var(--mb-chart-sales-fill)" />}

          {/* Primary lime line */}
          {primaryLine && (
            <path
              d={primaryLine}
              fill="none"
              stroke="var(--mb-chart-sales)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {/* Secondary dark green line */}
          {secondaryLine && (
            <path
              d={secondaryLine}
              fill="none"
              stroke="var(--mb-chart-purchase)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {/* Interactive hover columns */}
          {data.map((_, i) => {
            const colW = data.length === 1 ? innerW : innerW / (data.length - 1);
            const x = toX(i) - colW / 2;
            return (
              <rect
                key={i}
                x={Math.max(0, x)}
                y={padT}
                width={colW}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            );
          })}

          {hoverIdx !== null && (
            <>
              <line
                x1={primaryPts[hoverIdx].x}
                y1={padT}
                x2={primaryPts[hoverIdx].x}
                y2={padT + innerH}
                stroke="var(--mb-border-strong)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <circle
                cx={primaryPts[hoverIdx].x}
                cy={primaryPts[hoverIdx].y}
                r="4.5"
                fill="var(--mb-chart-sales)"
                stroke="var(--mb-surface)"
                strokeWidth="2"
              />
              {secondaryPts[hoverIdx] && (
                <circle
                  cx={secondaryPts[hoverIdx].x}
                  cy={secondaryPts[hoverIdx].y}
                  r="4"
                  fill="var(--mb-chart-purchase)"
                  stroke="var(--mb-surface)"
                  strokeWidth="2"
                />
              )}
            </>
          )}
        </svg>

        {hoverIdx !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 bg-surface border border-line rounded-lg shadow-popover px-3 py-2 text-label"
            style={{
              left: `${Math.min(82, Math.max(8, (primaryPts[hoverIdx].x / width) * 100))}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <div className="font-semibold text-ink mb-1">{data[hoverIdx].label}</div>
            <div className="flex items-center justify-between gap-4 text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--mb-chart-sales)' }} />
                {primaryLabel}
              </span>
              <span className="font-semibold text-ink tabular-nums">
                {formatValue(data[hoverIdx].primary)}
              </span>
            </div>
            {data[hoverIdx].secondary !== undefined && (
              <div className="flex items-center justify-between gap-4 text-ink-muted mt-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--mb-chart-purchase)' }} />
                  {secondaryLabel}
                </span>
                <span className="font-semibold text-ink tabular-nums">
                  {formatValue(data[hoverIdx].secondary!)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Clean X-axis labels */}
      <div className="flex items-center justify-between px-1 mt-1 text-label text-ink-muted">
        {data.map((d, i) => (
          <span key={`${d.label}-${i}`} className="truncate">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
};

/* ──────────────────────────────────────────────────────────
   Donut Chart with white segment gaps & vertical legend
────────────────────────────────────────────────────────── */
export interface DonutSlice {
  label: string;
  value: number;
  percentage?: number;
  colorVar?: string;
}

const DEFAULT_DONUT_COLORS = [
  'var(--mb-chart-cat-1)',
  'var(--mb-chart-cat-2)',
  'var(--mb-chart-cat-3)',
  'var(--mb-chart-cat-4)',
  'var(--mb-chart-cat-5)',
];

export const DonutChart: React.FC<{
  slices: DonutSlice[];
  size?: number;
  emptyMessage?: string;
}> = ({ slices, size = 148, emptyMessage = 'No category data available.' }) => {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);

  if (!slices.length || total <= 0) {
    return (
      <div className="flex items-center justify-center h-44 rounded-lg bg-surface-subtle border border-dashed border-line text-label-md text-ink-muted">
        {emptyMessage}
      </div>
    );
  }

  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = slices.length > 1 ? 4 : 0;

  let cumulative = 0;

  return (
    <div className="flex flex-col items-center gap-5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="shrink-0 -rotate-90"
        role="img"
        aria-label="Category distribution donut chart"
      >
        {slices.map((slice, idx) => {
          const fraction = Math.max(0, slice.value) / total;
          const dashLen = Math.max(0, fraction * circumference - gap);
          const offset = -cumulative * circumference;
          cumulative += fraction;
          const color = slice.colorVar || DEFAULT_DONUT_COLORS[idx % DEFAULT_DONUT_COLORS.length];

          return (
            <circle
              key={`${slice.label}-${idx}`}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dashLen} ${circumference}`}
              strokeDashoffset={offset}
              strokeLinecap="butt"
            />
          );
        })}
      </svg>

      <ul className="w-full space-y-2.5">
        {slices.map((slice, idx) => {
          const pct = slice.percentage ?? Math.round((slice.value / total) * 100);
          const color = slice.colorVar || DEFAULT_DONUT_COLORS[idx % DEFAULT_DONUT_COLORS.length];
          return (
            <li key={`${slice.label}-${idx}`} className="flex items-center justify-between gap-3 text-label-md">
              <span className="inline-flex items-center gap-2 text-ink truncate">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
                <span className="truncate">{slice.label}</span>
              </span>
              <span className="text-ink-muted font-medium tabular-nums shrink-0">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/* ──────────────────────────────────────────────────────────
   Vertical Bar Chart (latest/highlighted bar in lime)
────────────────────────────────────────────────────────── */
export interface BarChartItem {
  label: string;
  value: number;
  highlight?: boolean;
}

export const BarChart: React.FC<{
  data: BarChartItem[];
  formatValue?: (val: number) => string;
  height?: number;
  emptyMessage?: string;
}> = ({
  data,
  formatValue = (v) => v.toLocaleString('en-IN'),
  height = 220,
  emptyMessage = 'No data available for this period.',
}) => {
  if (!data || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center rounded-lg bg-surface-subtle border border-dashed border-line text-label-md text-ink-muted"
      >
        {emptyMessage}
      </div>
    );
  }

  const maxVal = Math.max(1, ...data.map((d) => d.value || 0));
  const anyExplicitHighlight = data.some((d) => d.highlight);

  return (
    <div className="w-full" style={{ height }}>
      <div className="h-[calc(100%-28px)] flex items-end gap-2 sm:gap-3 pt-4">
        {data.map((item, idx) => {
          const pct = Math.max(4, Math.round((Math.max(0, item.value) / maxVal) * 100));
          const isHighlight = anyExplicitHighlight ? Boolean(item.highlight) : idx === data.length - 1;
          return (
            <div
              key={`${item.label}-${idx}`}
              className="flex-1 h-full flex flex-col justify-end items-center group"
              title={`${item.label}: ${formatValue(item.value)}`}
            >
              <div
                className={clsx(
                  'w-full max-w-[38px] rounded-t-md transition-opacity duration-150 group-hover:opacity-85',
                  isHighlight ? 'bg-accent' : ''
                )}
                style={{
                  height: `${pct}%`,
                  ...(isHighlight ? {} : { backgroundColor: 'var(--mb-chart-bar)' }),
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="h-7 flex items-center gap-2 sm:gap-3 pt-2">
        {data.map((item, idx) => (
          <span
            key={`${item.label}-lbl-${idx}`}
            className="flex-1 text-center text-label text-ink-muted truncate"
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
};

/* ──────────────────────────────────────────────────────────
   Horizontal Progress Bar List (Revenue by category)
────────────────────────────────────────────────────────── */
export interface ProgressBarItem {
  label: string;
  percentage: number;
  valueText?: string;
}

export const ProgressBarList: React.FC<{
  items: ProgressBarItem[];
  emptyMessage?: string;
}> = ({ items, emptyMessage = 'No category breakdown available.' }) => {
  if (!items || items.length === 0) {
    return (
      <div className="py-10 text-center text-label-md text-ink-muted rounded-lg bg-surface-subtle border border-dashed border-line">
        {emptyMessage}
      </div>
    );
  }

  return (
    <ul className="space-y-4">
      {items.map((item, idx) => {
        const pct = Math.min(100, Math.max(0, Math.round(item.percentage)));
        return (
          <li key={`${item.label}-${idx}`} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-label-md">
              <span className="text-ink font-medium truncate">{item.label}</span>
              <span className="text-ink-muted tabular-nums shrink-0">
                {item.valueText ?? `${pct}%`}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
              <div
                className="h-full rounded-full bg-accent transition-all duration-150"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
};
