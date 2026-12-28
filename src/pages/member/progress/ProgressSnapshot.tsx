import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import profile from '../../profile/MemberProfile.module.css';
import { useProgress } from './progressQueries';
import styles from './Progress.module.css';

/** A small trend line; the numbers it shows are also in the tile text and its accessible name. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / span) * 24}`)
    .join(' ');
  return (
    <svg
      className={styles.spark}
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline points={points} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The Profile's "Progress" row: latest weight and body fat with their trend, linking to Progress. */
export default function ProgressSnapshot() {
  const { t, i18n } = useTranslation('preview');
  const data = useProgress().data;
  if (!data || data.measurements.length === 0) return null;
  const nf = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });
  const signed = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });
  const rows = data.measurements.slice(-12);
  const weights = rows.map((m) => m.weightKg);
  const fats = rows.flatMap((m) => (m.bodyFatPct === null ? [] : [m.bodyFatPct]));
  const fatChange = fats.length >= 2 ? fats[fats.length - 1]! - fats[0]! : null;
  const tiles = [
    {
      id: 'weight',
      label: t('progress.snapshot.weight'),
      value: t('progress.snapshot.kg', { v: nf.format(weights[weights.length - 1]!) }),
      change:
        data.weightChangeKg === null
          ? null
          : t('progress.snapshot.kg', { v: signed.format(data.weightChangeKg) }),
      values: weights,
    },
    ...(fats.length
      ? [
          {
            id: 'fat',
            label: t('progress.snapshot.bodyFat'),
            value: t('progress.snapshot.pct', { v: nf.format(fats[fats.length - 1]!) }),
            change:
              fatChange === null
                ? null
                : t('progress.snapshot.pct', { v: signed.format(fatChange) }),
            values: fats,
          },
        ]
      : []),
  ];
  return (
    <section className={styles.snapshot} aria-labelledby="snapshot-title">
      <div className={profile.cardHead}>
        <h2 id="snapshot-title" className={profile.h2}>
          {t('progress.snapshot.title')}
        </h2>
        <Link to="/member/progress" className={styles.snapshotLink}>
          {t('progress.snapshot.open')}
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <ul className={styles.snapshotTiles}>
        {tiles.map((tile) => (
          <li key={tile.id} className={styles.snapshotTile}>
            <span className={styles.snapshotLabel}>{tile.label}</span>
            <span className={styles.snapshotValue}>{tile.value}</span>
            {tile.change && (
              <span className={styles.snapshotChange}>
                {t('progress.snapshot.change', { v: tile.change })}
              </span>
            )}
            <Sparkline values={tile.values} />
          </li>
        ))}
      </ul>
    </section>
  );
}
