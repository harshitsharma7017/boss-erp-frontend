import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, CircleSlash } from 'lucide-react';
import { Badge, StatCard } from '../../components/ui/ui';
import { formatMonth } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import type { KpiTile } from '@contract';
import { useKpis } from './kpiQueries';
import styles from './KpiTiles.module.css';

function figure(tile: KpiTile, value: number, lang: string, perDay: (n: string) => string) {
  const nf = (max: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: max });
  switch (tile.unit) {
    case 'paise':
      return formatInr(value, lang);
    case 'percent':
      return `${nf(1).format(value)}%`;
    case 'per_day':
      return perDay(nf(1).format(value));
    default:
      return nf(0).format(value);
  }
}

/** "This month vs target" for the owner Overview: each main figure against its target, status in words. */
export default function KpiTiles() {
  const { t, i18n } = useTranslation('preview');
  const kpis = useKpis().data;
  // A failed or slow load leaves the rest of the Overview as it is: the tiles simply appear when ready.
  if (!kpis) return null;
  const lang = i18n.language;
  const perDay = (n: string) => t('kpiTiles.perDay', { value: n });
  const month = formatMonth(kpis.month, lang, 'long').replace(/\s*\d{4}$/, '');
  const elapsed = Math.round((kpis.tiles[0]?.elapsedFraction ?? 0) * 100);
  return (
    <section aria-labelledby="kpi-title" className={styles.section}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <h2 id="kpi-title" className={styles.title}>
            {t('kpiTiles.title', { month })}
          </h2>
          <p className={styles.sub}>{t('kpiTiles.elapsed', { percent: elapsed, month })}</p>
        </div>
      </div>
      <ul className={styles.grid}>
        {kpis.tiles.map((tile) => (
          <li key={tile.kpi}>
            <StatCard
              label={t(`team.kpi.names.${tile.kpi}`)}
              value={
                <>
                  {tile.actual === null ? '–' : figure(tile, tile.actual, lang, perDay)}
                  {tile.target !== null && (
                    <span className={styles.of}>
                      {t('kpiTiles.of', { target: figure(tile, tile.target, lang, perDay) })}
                    </span>
                  )}
                </>
              }
              badge={
                <Badge
                  tone={
                    tile.status === 'on_track'
                      ? 'success'
                      : tile.status === 'behind'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {tile.status === 'on_track' && <CheckCircle2 size={12} aria-hidden="true" />}
                  {tile.status === 'behind' && <AlertTriangle size={12} aria-hidden="true" />}
                  {(tile.status === 'no_target' || tile.status === 'no_data') && (
                    <CircleSlash size={12} aria-hidden="true" />
                  )}
                  {t(`kpiTiles.status.${tile.status}`)}
                </Badge>
              }
            />
          </li>
        ))}
      </ul>
      <Link to="/admin/team?tab=kpi" className={styles.link}>
        {t('kpiTiles.setTargets')}
      </Link>
    </section>
  );
}
