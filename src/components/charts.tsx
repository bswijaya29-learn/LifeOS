import { useId } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  title?: string;
  tone?: 'accent' | 'study' | 'break' | 'leisure' | 'personal';
}

export function BarChart({
  data,
  height = 150,
  formatValue = (value) => String(value),
  labelEvery,
}: {
  data: BarDatum[];
  height?: number;
  formatValue?: (value: number) => string;
  labelEvery?: number;
}) {
  const max = Math.max(1, ...data.map((item) => item.value));
  const step = labelEvery ?? Math.max(1, Math.ceil(data.length / 8));
  return (
    <div className="chart">
      <div className="chart-bars" style={{ height }}>
        {data.map((item, index) => (
          <div className="chart-bar-wrap" key={`${item.label}-${index}`}>
            <div
              className={`chart-bar ${item.tone && item.tone !== 'accent' ? item.tone : ''}`}
              style={{ height: `${(item.value / max) * 100}%` }}
              title={`${item.title ?? item.label}: ${formatValue(item.value)}`}
            />
          </div>
        ))}
      </div>
      <div className="chart-labels">
        {data.map((item, index) => (
          <span key={`${item.label}-label-${index}`}>
            {index % step === 0 || index === data.length - 1 ? item.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface StackSegment {
  label: string;
  value: number;
  color: string;
}

export function StackedBarChart({
  data,
  height = 150,
  formatValue = (value) => String(value),
  labelEvery,
}: {
  data: Array<{ label: string; segments: StackSegment[] }>;
  height?: number;
  formatValue?: (total: number) => string;
  labelEvery?: number;
}) {
  const totals = data.map((item) => item.segments.reduce((sum, segment) => sum + segment.value, 0));
  const max = Math.max(1, ...totals);
  const step = labelEvery ?? Math.max(1, Math.ceil(data.length / 8));
  return (
    <div className="chart">
      <div className="chart-bars" style={{ height }}>
        {data.map((item, index) => {
          const total = totals[index] ?? 0;
          return (
            <div className="chart-bar-wrap" key={`stack-${item.label}-${index}`}>
              <div
                style={{
                  width: '100%',
                  height: `${(total / max) * 100}%`,
                  display: 'flex',
                  flexDirection: 'column-reverse',
                  gap: 1,
                  minHeight: total > 0 ? 2 : 0,
                  borderRadius: '3px 3px 0 0',
                  overflow: 'hidden',
                }}
                title={`${item.label}: ${formatValue(total)}`}
              >
                {item.segments.map((segment) => (
                  <div
                    key={segment.label}
                    style={{
                      height: total > 0 ? `${(segment.value / total) * 100}%` : '0%',
                      background: segment.color,
                      opacity: 0.9,
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="chart-labels">
        {data.map((item, index) => (
          <span key={`stack-label-${item.label}-${index}`}>
            {index % step === 0 || index === data.length - 1 ? item.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ChartLegend({
  items,
}: {
  items: Array<{ label: string; color: string }>;
}) {
  return (
    <div className="chart-legend">
      {items.map((item) => (
        <span className="item" key={item.label}>
          <span className="swatch" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function Sparkline({
  values,
  height = 64,
  color = 'var(--accent)',
}: {
  values: number[];
  height?: number;
  color?: string;
}) {
  const id = useId().replace(/:/g, '');
  const width = 100;
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = values.length <= 1 ? 0 : (index / (values.length - 1)) * width;
    const y = height - (value / max) * (height - 8) - 4;
    return { x, y };
  });
  const line = points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
  const area = `0,${height} ${line} ${width},${height}`;
  const last = points[points.length - 1];

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={{ height }}
    >
      <defs>
        <linearGradient id={`spark-fill-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {values.length > 1 ? <polygon points={area} fill={`url(#spark-fill-${id})`} /> : null}
      <polyline points={line} stroke={color} />
      {last ? <circle cx={last.x} cy={last.y} r="1.8" stroke={color} /> : null}
    </svg>
  );
}

export function Donut({
  segments,
  size = 160,
  centerValue,
  centerLabel,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  size?: number;
  centerValue?: string;
  centerLabel?: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--surface-3)"
        strokeWidth={stroke}
      />
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {segments
          .filter((segment) => segment.value > 0)
          .map((segment) => {
            const portion = total > 0 ? segment.value / total : 0;
            const dash = portion * circumference;
            const element = (
              <circle
                key={segment.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              >
                <title>{`${segment.label}: ${segment.value}`}</title>
              </circle>
            );
            offset += dash;
            return element;
          })}
      </g>
      {centerValue ? (
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="central"
          className="donut-center"
        >
          {centerValue}
        </text>
      ) : null}
      {centerLabel ? (
        <text x="50%" y="60%" textAnchor="middle" className="donut-center-sub">
          {centerLabel}
        </text>
      ) : null}
    </svg>
  );
}
