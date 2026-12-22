import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import type { CallRow } from '@contract';
import { Badge, Button, Card, Tabs, type TabItem } from '../../components/ui/ui';
import { addDays, formatDate, formatTime, todayIst } from '../../lib/dates';
import { useCalls, type CallView } from './aiCallQueries';
import { TranscriptSheet } from './TranscriptSheet';
import styles from './AiCalls.module.css';

const FILTER_LABEL: Record<CallView, string> = {
  all: 'all',
  leads: 'leads',
  not_leads: 'notLeads',
};

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** The call log: all calls, the leads, or the rest, newest first, a page at a time. */
export function CallsTab() {
  const { t, i18n } = useTranslation('preview');
  const [view, setView] = useState<CallView>('all');
  const query = useCalls(view);
  const [reading, setReading] = useState<CallRow | null>(null);
  const lang = i18n.language;
  const today = todayIst();
  const calls = query.data?.pages.flatMap((p) => p.calls) ?? [];
  const items: TabItem<CallView>[] = (['all', 'leads', 'not_leads'] as const).map((id) => ({
    id,
    label: t(`aiCalls.filters.${FILTER_LABEL[id]}`),
  }));

  const day = (iso: string) => {
    const d = todayIst(new Date(iso));
    if (d === today) return t('aiCalls.today');
    if (d === addDays(today, -1)) return t('aiCalls.yesterday');
    return formatDate(d, lang);
  };

  const outcome = (c: CallRow) => {
    if (c.outcome === 'lead' && c.lead) {
      const { name, goal, preferredTime } = c.lead;
      return goal && preferredTime
        ? t('aiCalls.outcome.lead_details', {
            name,
            goal: t(`inquiries.goal.${goal}`, { ns: 'translation' }),
            time: t(`inquiries.time.${preferredTime}`, { ns: 'translation' }),
          })
        : t('aiCalls.outcome.lead', { name });
    }
    if (c.outcome === 'existing_member')
      return c.existingMember
        ? t('aiCalls.outcome.existing_member', { name: c.existingMember.firstName })
        : t('aiCalls.outcome.existing_member_anon');
    return t(`aiCalls.outcome.${c.outcome === 'lead' ? 'unknown' : c.outcome}`);
  };

  return (
    <>
      <Tabs
        items={items}
        value={view}
        onChange={setView}
        label={t('aiCalls.filtersLabel')}
        idPrefix="calls"
      />
      <div role="tabpanel" id="calls-panel" aria-labelledby={`calls-tab-${view}`}>
        {query.isError && <p role="alert">{t('common.loadError')}</p>}
        {query.isPending && <p className={styles.sub}>{t('common.loading')}</p>}
        {query.isSuccess && calls.length === 0 && (
          <p className={styles.sub}>{t('aiCalls.empty')}</p>
        )}
        <ul className={styles.list}>
          {calls.map((c) => (
            <li key={c.id}>
              <Card className={styles.card}>
                <div className={styles.head}>
                  <h3 className={styles.when}>
                    {day(c.at)} {formatTime(c.at, lang)}
                  </h3>
                  {c.outcome === 'lead' ? (
                    <Badge tone="success">
                      <Check size={12} aria-hidden="true" />
                      {t('aiCalls.filters.leads')}
                    </Badge>
                  ) : (
                    <Badge>
                      <X size={12} aria-hidden="true" />
                      {t('aiCalls.outcome.not_lead')}
                    </Badge>
                  )}
                </div>
                <ul className={styles.lines}>
                  <li>
                    {c.durationSec === null
                      ? t('aiCalls.afterHours')
                      : t('aiCalls.length', { time: clock(c.durationSec) })}
                  </li>
                  <li>{t('aiCalls.caller', { number: c.callerMasked })}</li>
                  <li>
                    {t('aiCalls.language', {
                      language: c.language ? t(`aiCalls.languages.${c.language}`) : '—',
                    })}
                  </li>
                </ul>
                <p className={styles.outcome}>{outcome(c)}</p>
                {c.summary && <p className={styles.sub}>{c.summary}</p>}
                {c.leadStatus !== 'none' && (
                  <p className={styles.sub}>{t(`aiCalls.leadStatus.${c.leadStatus}`)}</p>
                )}
                {(c.hasTranscript || c.inquiryId) && (
                  <div className={styles.buttons}>
                    {c.inquiryId && (
                      <Link to={`/admin/inquiries/${c.inquiryId}`}>{t('aiCalls.openInquiry')}</Link>
                    )}
                    {c.hasTranscript && (
                      <Button onClick={() => setReading(c)}>{t('aiCalls.transcript.open')}</Button>
                    )}
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
        {query.hasNextPage && (
          <div className={styles.buttons}>
            <Button disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              {t('aiCalls.more')}
            </Button>
          </div>
        )}
      </div>
      {reading && <TranscriptSheet call={reading} onClose={() => setReading(null)} />}
    </>
  );
}
