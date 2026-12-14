import type { CSSProperties } from 'react';
import styles from './Nutrition.module.css';

const CENTRE = 66;
const OUTER = 55;
const INNER = 42;
const OUTER_STROKE = 9;
const INNER_STROKE = 7;

/** One arc of a concentric activity ring, starting at 12 o'clock with smooth CSS offset reveal. */
function Arc({
  r,
  strokeWidth,
  percent,
  className,
}: {
  r: number;
  strokeWidth: number;
  percent: number;
  className: string;
}) {
  const c = 2 * Math.PI * r;
  const dashOffset = c - (percent / 100) * c;
  return (
    <>
      <circle cx={CENTRE} cy={CENTRE} r={r} className={styles.track} strokeWidth={strokeWidth} />
      <circle
        cx={CENTRE}
        cy={CENTRE}
        r={r}
        className={className}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={dashOffset}
        style={{ '--circ': c, '--target-offset': dashOffset } as CSSProperties}
        transform={`rotate(-90 ${CENTRE} ${CENTRE})`}
      />
    </>
  );
}

/** Concentric calorie (outer) and protein (inner) rings with the "left" or "over" figure in the centre. */
export function NutritionRings({
  calPercent,
  proteinPercent,
  centreValue,
  centreUnit,
  over = false,
  label,
}: {
  calPercent: number;
  proteinPercent: number;
  centreValue: string;
  centreUnit: string;
  over?: boolean;
  label: string;
}) {
  return (
    <div className={styles.rings} role="img" aria-label={label}>
      <svg viewBox="0 0 132 132" aria-hidden="true" focusable="false">
        <Arc
          r={OUTER}
          strokeWidth={OUTER_STROKE}
          percent={calPercent}
          className={styles.arcCalories!}
        />
        <Arc
          r={INNER}
          strokeWidth={INNER_STROKE}
          percent={proteinPercent}
          className={styles.arcProtein!}
        />
      </svg>
      <span className={styles.ringCentre} aria-hidden="true">
        <span className={`${styles.ringValue} ${styles.figure} ${over ? styles.ringOver : ''}`}>
          {centreValue}
        </span>
        <span className={styles.ringUnit}>{centreUnit}</span>
      </span>
    </div>
  );
}
