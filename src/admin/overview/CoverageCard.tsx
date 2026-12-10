import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, CircleAlert } from 'lucide-react';
import { COVER_BLOCKS, type RosterWeek } from '@contract';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { formatWeekday } from '../../lib/dates';
import styles from './Overview.module.css';

/** One tile per day with both cover blocks as the API reports them; red when any block is short. */
export function CoverageCard({ week, today }: { week: RosterWeek; today: string }) {
  const { t, i18n } = useTranslation();
  const shortDays = week.dates.filter((d) => week.cover.some((c) => c.date === d && c.short));
  return (
    <Card aria-labelledby="coverage-title">
      <CardHeader
        headingId="coverage-title"
        title={t('overview.coverage.title')}
        subtitle={t('overview.coverage.subtitle')}
        action={
          shortDays.length > 0 ? (
            <Badge tone="error">
              <AlertTriangle size={12} aria-hidden="true" />
              {t('overview.coverage.understaffedDays', { count: shortDays.length })}
            </Badge>
          ) : undefined
        }
      />
      <ul className={styles.tiles}>
        {week.dates.map((date) => {
          const cells = COVER_BLOCKS.map((b) =>
            week.cover.find((c) => c.date === date && c.block === b),
          );
          const short = cells.some((c) => c?.short);
          const isToday = date === today;
          return (
            <li
              key={date}
              className={`${styles.tile} ${short ? styles.tileShort : ''} ${isToday ? styles.tileToday : ''}`}
              data-short={short || undefined}
            >
              <div className={styles.tileHead}>
                <span>{formatWeekday(date, i18n.language)}</span>
                {short ? (
                  <CircleAlert size={14} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={14} aria-hidden="true" className={styles.okIcon} />
                )}
              </div>
              {COVER_BLOCKS.map((block, i) => {
                const cell = cells[i];
                if (!cell) return null;
                return (
                  <div
                    key={block}
                    className={styles.tileBlock}
                    aria-label={`${t(`roster.cover.${block}`)}: ${t('roster.cover.label', { required: cell.required, onFloor: cell.onFloor })}`}
                  >
                    <span className={styles.tileBlockName}>{t(`roster.cover.${block}`)}</span>
                    <span className={`${styles.tileValue} mono`}>
                      {cell.onFloor}/{cell.required}
                    </span>
                  </div>
                );
              })}
              <span className={styles.tileState}>
                {short
                  ? t('overview.coverage.short')
                  : isToday
                    ? t('overview.coverage.today')
                    : t('overview.coverage.covered')}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
