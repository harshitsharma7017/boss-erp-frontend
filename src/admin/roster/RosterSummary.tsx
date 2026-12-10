import { useTranslation } from 'react-i18next';
import { AlertTriangle, Clock, ShieldCheck, Users } from 'lucide-react';
import type { RosterWeek } from '@contract';
import { Badge, StatCard } from '../../components/ui/ui';
import { formatDay, formatHours } from '../../lib/dates';
import styles from './Roster.module.css';

/** Four KPI tiles. Counting only: every figure is a count or sum of API fields. */
export function RosterSummary({ week }: { week: RosterWeek }) {
  const { t, i18n } = useTranslation();
  const minutes = week.trainers.reduce((n, x) => n + x.minutes, 0);
  const shortCells = week.cover.filter((c) => c.short);
  const pct = week.cover.length
    ? Math.round(((week.cover.length - shortCells.length) / week.cover.length) * 1000) / 10
    : null;
  const firstShort = week.flags.find((f) => f.type === 'SHORT_COVER');
  const over = week.flags.filter((f) => f.type === 'OVER_48').length;
  const other = week.flags.filter((f) => f.type !== 'SHORT_COVER').length;
  return (
    <section className={styles.kpis} aria-label={t('roster.summary')}>
      <StatCard
        label={t('roster.kpi.hours')}
        icon={Clock}
        value={t('roster.hoursValue', { hours: formatHours(minutes) })}
        badge={<Badge>{t('roster.kpi.trainers', { count: week.trainers.length })}</Badge>}
      />
      <StatCard
        label={t('roster.kpi.coverage')}
        icon={ShieldCheck}
        value={pct === null ? '–' : `${pct}%`}
        badge={
          shortCells.length ? (
            <Badge tone="warning">{t('roster.kpi.short', { count: shortCells.length })}</Badge>
          ) : (
            <Badge tone="success">{t('roster.kpi.covered')}</Badge>
          )
        }
      />
      <StatCard
        alert={!!firstShort}
        title
        icon={AlertTriangle}
        label={t('roster.kpi.shortCover')}
        value={
          firstShort?.type === 'SHORT_COVER'
            ? `${formatDay(firstShort.date, i18n.language)} ${t(`roster.cover.${firstShort.block}`)}`
            : t('roster.kpi.noShort')
        }
        badge={
          firstShort?.type === 'SHORT_COVER' && (
            <Badge tone="warning">
              {t('roster.cover.label', {
                required: firstShort.required,
                onFloor: firstShort.onFloor,
              })}
            </Badge>
          )
        }
      />
      <StatCard
        label={t('roster.kpi.flags')}
        icon={Users}
        value={other}
        badge={over > 0 && <Badge tone="critical">{t('roster.kpi.over', { count: over })}</Badge>}
      />
    </section>
  );
}
