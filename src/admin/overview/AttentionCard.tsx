import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2 } from 'lucide-react';
import type { AttendanceBoard, RequestDto, RosterWeek } from '@contract';
import { Badge, CountBadge, type Tone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDay } from '../../lib/dates';
import { useFlagText } from '../roster/flagText';
import { ATTENTION_ORDER, flagKind, type AttentionKind } from './derive';
import styles from './Overview.module.css';

const LIMIT = 6;

interface Item {
  key: string;
  kind: AttentionKind;
  title: string;
  meta: string;
  badge: string;
  tone: Tone;
  action: { to: string; label: string } | { review: RequestDto; label: string };
}

const TONE: Record<AttentionKind, Tone> = {
  missed: 'error',
  shortCover: 'error',
  over48: 'warning',
  request: 'info',
  late: 'warning',
  noWeeklyOff: 'warning',
  gap: 'neutral',
};

/** Flags, today's missed and late check-ins and (owner) pending requests, each with a real action. */
export function AttentionCard({
  week,
  board,
  requests,
  onReview,
}: {
  week: RosterWeek;
  board: AttendanceBoard;
  nowMin: number;
  requests: RequestDto[];
  onReview?: (r: RequestDto) => void;
}) {
  const { t, i18n } = useTranslation();
  const [all, setAll] = useState(false);
  const nameOf = (id: string) => week.trainers.find((x) => x.trainerId === id)?.firstName ?? '';
  const flagText = useFlagText(nameOf);
  const roster = (focus: string) => `/admin/roster?week=${week.weekStart}&focus=${focus}`;
  const items: Item[] = [];

  for (const row of board.rows) {
    for (const seg of row.segments) {
      if (seg.status === 'missed') {
        items.push({
          key: `missed-${row.trainerId}-${seg.segment}`,
          kind: 'missed',
          title: t('overview.attention.missed'),
          meta: t('overview.attention.missedMeta', { name: row.firstName, time: seg.start }),
          badge: t('overview.attention.critical'),
          tone: TONE.missed,
          action: { to: '/admin/attendance', label: t('overview.attention.openAttendance') },
        });
      } else if (seg.status === 'late') {
        items.push({
          key: `late-${row.trainerId}-${seg.segment}`,
          kind: 'late',
          title: t('overview.attention.late'),
          meta: t('overview.attention.lateMeta', { name: row.firstName, count: seg.lateMinutes }),
          badge: t('status.late'),
          tone: TONE.late,
          action: { to: '/admin/attendance', label: t('overview.attention.openAttendance') },
        });
      }
    }
  }

  week.flags.forEach((flag, i) => {
    const kind = flagKind(flag);
    const focus =
      flag.type === 'SHORT_COVER'
        ? `cover-${flag.date}-${flag.block}`
        : flag.type === 'GAP'
          ? `cell-${flag.trainerId}-${flag.date}`
          : `cell-${flag.trainerId}-${week.dates[0]}`;
    items.push({
      key: `flag-${i}`,
      kind,
      title: t(`overview.attention.${kind}`),
      meta: flagText(flag),
      badge: t(`overview.attention.badge.${kind}`),
      tone: TONE[kind],
      action: { to: roster(focus), label: t('overview.attention.openRoster') },
    });
  });

  for (const r of requests) {
    items.push({
      key: `req-${r.id}`,
      kind: 'request',
      title: t(r.type === 'swap' ? 'overview.attention.swap' : 'overview.attention.dayOff'),
      meta: t('overview.attention.requestMeta', {
        name: r.trainerName,
        day: formatDay(r.date, i18n.language),
      }),
      badge: t(`requests.types.${r.type}`),
      tone: TONE.request,
      action: { review: r, label: t('overview.attention.review') },
    });
  }

  items.sort((a, b) => ATTENTION_ORDER.indexOf(a.kind) - ATTENTION_ORDER.indexOf(b.kind));

  return (
    <Card aria-labelledby="attention-title" className={styles.attention}>
      <CardHeader
        headingId="attention-title"
        title={t('overview.attention.title')}
        subtitle={t('overview.attention.subtitle')}
        action={
          <CountBadge count={items.length} tone="error" label={t('overview.attention.title')} />
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={CheckCircle2} title={t('overview.attention.none')} />
      ) : (
        <ul className={styles.attentionList}>
          {(all ? items : items.slice(0, LIMIT)).map((item) => (
            <li key={item.key} className={styles.attentionItem}>
              <div className={styles.attentionTop}>
                <div>
                  <p className={styles.attentionTitle}>{item.title}</p>
                  <p className={styles.attentionMeta}>{item.meta}</p>
                </div>
                <Badge tone={item.tone}>{item.badge}</Badge>
              </div>
              {'to' in item.action ? (
                <Button size="sm" to={item.action.to}>
                  {item.action.label}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => onReview?.((item.action as { review: RequestDto }).review)}
                >
                  {item.action.label}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {items.length > LIMIT && (
        <Button className={styles.showAll} variant="ghost" onClick={() => setAll((v) => !v)}>
          {all
            ? t('overview.attention.showLess')
            : t('overview.attention.showAll', { count: items.length })}
        </Button>
      )}
    </Card>
  );
}
