import { ChartTable } from './ChartTable';
import { lineScale } from './scale';
import styles from './Charts.module.css';

export interface LinePoint {
  key: string;
  /** Short, under the axis ("12 Dec"). Only some points get one when there are many. */
  label: string;
  /** The full name for the hover title and the table. */
  title: string;
  value: number;
}

const W = 360;
const H = 200;
const LEFT = 40;
const RIGHT = 24;
const TOP = 16;
const BOTTOM = 34;

/**
 * One series as a line with a dot on each point, drawn as SVG (no chart library). The axis need not
 * include zero. `label` is the spoken summary (role="img"); the same figures are in a hidden table.
 * The latest value is printed beside the last dot. Scales with the width of its box.
 */
export function LineChart({
  label,
  points,
  valueHeader,
  firstHeader,
  formatValue,
}: {
  label: string;
  points: LinePoint[];
  /** Header of the value column in the table ("Weight (kg)"). */
  valueHeader: string;
  firstHeader: string;
  formatValue: (value: number) => string;
}) {
  const scale = lineScale(points.map((p) => p.value));
  const n = points.length;
  const x = (i: number) =>
    LEFT + (n <= 1 ? (W - LEFT - RIGHT) / 2 : (i / (n - 1)) * (W - LEFT - RIGHT));
  const y = (v: number) => TOP + ((scale.max - v) / (scale.max - scale.min)) * (H - TOP - BOTTOM);
  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join('');
  // About five labels under the axis, always including the first and the last.
  const every = Math.max(1, Math.ceil(n / 5));
  const last = points[n - 1];
  return (
    <div className={styles.chart}>
      <div className={styles.lineBox} role="img" aria-label={label}>
        <svg viewBox={`0 0 ${W} ${H}`} className={styles.lineSvg} aria-hidden="true">
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(tick)} y2={y(tick)} className={styles.grid} />
              <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" className={styles.tick}>
                {tick}
              </text>
            </g>
          ))}
          {n > 1 && <path d={path} className={styles.line} />}
          {points.map((p, i) => (
            <g key={p.key}>
              <title>{`${p.title}: ${formatValue(p.value)}`}</title>
              <circle cx={x(i)} cy={y(p.value)} r={i === n - 1 ? 4.5 : 3} className={styles.dot} />
              {(i % every === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= every) && (
                <text
                  x={x(i)}
                  y={H - BOTTOM + 18}
                  textAnchor={i === n - 1 && n > 1 ? 'end' : 'middle'}
                  className={styles.cat}
                >
                  {p.label}
                </text>
              )}
            </g>
          ))}
          {last && (
            <text
              x={x(n - 1) - 8}
              // Beside a falling line the label goes under it, beside a rising one above it: never on the line.
              y={y(last.value) + (n > 1 && points[n - 2]!.value > last.value ? 20 : -10)}
              textAnchor="end"
              className={styles.valueLabel}
            >
              {formatValue(last.value)}
            </text>
          )}
        </svg>
      </div>
      <ChartTable
        caption={label}
        firstHeader={firstHeader}
        headers={[valueHeader]}
        rows={points.map((p) => ({ key: p.key, header: p.title, cells: [formatValue(p.value)] }))}
      />
    </div>
  );
}
