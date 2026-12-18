import { useEffect, useId, useRef, useState } from 'react';
import { ChartTable } from './ChartTable';
import { niceScale } from './scale';
import styles from './Charts.module.css';

/** Colour comes from the tone; expenses and losses also carry a hatch, so identity is never colour alone. */
export type BarTone = 'income' | 'expense';

export interface BarSeries {
  id: string;
  name: string;
  /** Paise, or counts when the chart sets `minStep` 1. Negative values are allowed. */
  values: number[];
  tone: BarTone;
  /** Draw the hatch over the bars (the second channel for expenses). */
  hatch?: boolean;
  /** Negative values draw in the loss colour, hatched (profit). */
  lossBelowZero?: boolean;
}

export interface BarCategory {
  key: string;
  /** Short, on the axis ("Dec"). */
  label: string;
  /** The full name for the hover title and the table ("December 2026 so far"); defaults to `label`. */
  title?: string;
  /** A second line under the label, for example "so far" or the year. */
  note?: string;
}

const BAR = 16;
const GAP = 2;
const SLOT_PAD = 5;
const SLOT_MIN = 40;
const TOP = 22;
const PLOT = 150;
const BELOW = 18;
const LABEL_ROWS = 36;

/** A rounded data end (4 px) and a square base on the zero line. */
function barPath(x: number, w: number, y0: number, y: number): string {
  const h = Math.abs(y - y0);
  const r = Math.min(4, h, w / 2);
  if (y <= y0) {
    return `M${x},${y0}V${y + r}a${r},${r} 0 0 1 ${r},${-r}H${x + w - r}a${r},${r} 0 0 1 ${r},${r}V${y0}Z`;
  }
  return `M${x},${y0}V${y - r}a${r},${r} 0 0 0 ${r},${r}H${x + w - r}a${r},${r} 0 0 0 ${r},${-r}V${y0}Z`;
}

/**
 * A value printed beside a bar on a surface-coloured pill, so it never sits on a bar's colour or
 * hatch (text contrast is then against the surface). Width is estimated from the text length.
 */
function ValueLabel({ text, center, y }: { text: string; center: number; y: number }) {
  const w = Math.ceil(text.length * 6.9) + 8;
  return (
    <g>
      <rect x={center - w / 2} y={y - 13} width={w} height={18} rx={4} className={styles.pill} />
      <text x={center} y={y} textAnchor="middle" className={styles.valueLabel}>
        {text}
      </text>
    </g>
  );
}

/**
 * Monthly bars drawn as SVG, no chart library. One axis that always contains zero, so a negative
 * value (a loss) hangs below the baseline. `label` is the spoken summary (role="img"); the figures
 * are also in a table: its own hidden one, or the visible one named by `tableId`. Values are
 * paise; the caller formats them (`formatValue` in titles and the table, `formatAxis` on the axis).
 * Wide ranges scroll sideways inside the chart's own box.
 */
export function BarChart({
  label,
  categories,
  series,
  formatValue,
  formatAxis,
  lossName,
  labelLast,
  minStep,
  tableId,
  tableCaption,
  firstHeader,
}: {
  label: string;
  categories: BarCategory[];
  series: BarSeries[];
  formatValue: (paise: number) => string;
  /** A tick or label in the unit of `axisMax` (the largest value on the axis): one unit per axis. */
  formatAxis: (paise: number, axisMax: number) => string;
  /** The word for a negative value ("Loss"). Used in the legend and in the label on the latest bar. */
  lossName?: string;
  /** Print the value above or below the latest bar of a single series. */
  labelLast?: boolean;
  /** The smallest axis step: 100 (₹1, the default) for paise, 1 for a chart of counts. */
  minStep?: number;
  /** A visible table elsewhere on the page that carries the same figures. */
  tableId?: string;
  /** The hidden table's caption and first column header; not needed with `tableId`. */
  tableCaption?: string;
  firstHeader?: string;
}) {
  const hatchId = useId();
  // On a wide screen the months spread to fill the box; on a phone they keep their minimum and scroll.
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    watch.observe(el);
    setBoxWidth(el.clientWidth);
    return () => watch.disconnect();
  }, []);
  const all = series.flatMap((s) => s.values);
  const scale = niceScale(all, 4, minStep);
  const axisMax = Math.max(Math.abs(scale.min), Math.abs(scale.max));
  const axisLabels = scale.ticks.map((tick) => formatAxis(tick, axisMax));
  const axisW = Math.ceil(Math.max(...axisLabels.map((l) => l.length)) * 6.8) + 12;
  const n = series.length;
  // The printed value on the latest bar is centred on it and can reach past the last slot.
  const rightPad = labelLast ? 32 : 8;
  const natural = Math.max(SLOT_MIN, n * BAR + (n - 1) * GAP + 2 * SLOT_PAD);
  const slot = Math.max(natural, Math.floor((boxWidth - axisW - rightPad) / categories.length));
  const width = axisW + categories.length * slot + rightPad;
  const height = TOP + PLOT + BELOW + LABEL_ROWS;
  const y = (v: number) => TOP + ((scale.max - v) / (scale.max - scale.min)) * PLOT;
  const y0 = y(0);
  const hasLoss = !!lossName && series.some((s) => s.lossBelowZero && s.values.some((v) => v < 0));
  const showLegend = n > 1 || hasLoss;
  const lastIndex = categories.length - 1;

  return (
    <div className={styles.chart}>
      <div
        className={styles.scroller}
        ref={box}
        role="img"
        aria-label={label}
        aria-describedby={tableId}
        tabIndex={0}
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <defs>
            <pattern
              id={hatchId}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2="6" className={styles.hatchLine} strokeWidth="2" />
            </pattern>
          </defs>
          {scale.ticks.map((tick, i) => (
            <g key={tick}>
              <line
                x1={axisW}
                x2={width - rightPad}
                y1={y(tick)}
                y2={y(tick)}
                className={tick === 0 ? styles.baseline : styles.grid}
              />
              <text x={axisW - 6} y={y(tick) + 4} textAnchor="end" className={styles.tick}>
                {axisLabels[i]}
              </text>
            </g>
          ))}
          {categories.map((cat, i) => {
            const x = axisW + i * slot;
            return (
              <g key={cat.key}>
                <title>
                  {`${cat.title ?? `${cat.label}${cat.note ? ` ${cat.note}` : ''}`}: ${series
                    .map((s) => `${s.name} ${formatValue(s.values[i] ?? 0)}`)
                    .join(', ')}`}
                </title>
                <rect x={x} y={TOP} width={slot} height={PLOT} className={styles.hit} />
                {series.map((s, j) => {
                  const v = s.values[i] ?? 0;
                  if (v === 0) return null;
                  const loss = !!s.lossBelowZero && v < 0;
                  const bx = x + (slot - (n * BAR + (n - 1) * GAP)) / 2 + j * (BAR + GAP);
                  const by = Math.abs(y(v) - y0) < 1 ? (v > 0 ? y0 - 1 : y0 + 1) : y(v);
                  const d = barPath(bx, BAR, y0, by);
                  const tone = loss
                    ? styles.loss
                    : s.tone === 'income'
                      ? styles.income
                      : styles.expense;
                  return (
                    <g key={s.id}>
                      <path d={d} className={tone} />
                      {(s.hatch || loss) && <path d={d} fill={`url(#${hatchId})`} />}
                      {labelLast && n === 1 && i === lastIndex && (
                        <ValueLabel
                          text={loss ? `${lossName} ${formatAxis(-v, -v)}` : formatAxis(v, v)}
                          center={bx + BAR / 2}
                          y={v < 0 ? by + 15 : by - 5}
                        />
                      )}
                    </g>
                  );
                })}
                <text
                  x={x + slot / 2}
                  y={TOP + PLOT + BELOW + 14}
                  textAnchor="middle"
                  className={styles.cat}
                >
                  {cat.label}
                </text>
                {cat.note && (
                  <text
                    x={x + slot / 2}
                    y={TOP + PLOT + BELOW + 28}
                    textAnchor="middle"
                    className={styles.note}
                  >
                    {cat.note}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {showLegend && (
        <ul className={styles.legend}>
          {series.map((s) => (
            <li key={s.id}>
              <span
                className={`${styles.swatch} ${s.tone === 'income' ? styles.income : styles.expense} ${s.hatch ? styles.hatched : ''}`}
                aria-hidden="true"
              />
              {s.name}
            </li>
          ))}
          {hasLoss && (
            <li>
              <span
                className={`${styles.swatch} ${styles.loss} ${styles.hatched}`}
                aria-hidden="true"
              />
              {lossName}
            </li>
          )}
        </ul>
      )}
      {!tableId && (
        <ChartTable
          caption={tableCaption ?? label}
          firstHeader={firstHeader ?? ''}
          headers={series.map((s) => s.name)}
          rows={categories.map((c, i) => ({
            key: c.key,
            header: c.title ?? c.label,
            cells: series.map((s) => formatValue(s.values[i] ?? 0)),
          }))}
        />
      )}
    </div>
  );
}
