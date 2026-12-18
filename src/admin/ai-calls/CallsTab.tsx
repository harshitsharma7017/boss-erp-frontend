import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import { Badge, Button, Card, Tabs, type TabItem } from '../../components/ui/ui';
import { formatDate, todayIst } from '../../lib/dates';
import { useCalls } from './aiCallQueries';
import type { Call } from './demoData';
import { TranscriptSheet } from './TranscriptSheet';
import styles from './AiCalls.module.css';

type Filter = 'all' | 'leads' | 'notLeads';
const isLead = (c: Call) => c.kind === 'lead';

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** The call log: all calls, the genuine leads, or the rest. Sample rows; nothing links to Inquiries. */
export function CallsTab() {
  const { t, i18n } = useTranslation('preview');
  const calls = useCalls().data ?? [];
  const [filter, setFilter] = useState<Filter>('all');
  const [reading, setReading] = useState<string | null>(null);
  const lang = i18n.language;
  const today = todayIst();
  const shown = calls.filter((c) =>
    filter === 'all' ? true : filter === 'leads' ? isLead(c) : !isLead(c),
  );
  const count = (f: Filter) =>
    f === 'all' ? calls.length : calls.filter((c) => (f === 'leads') === isLead(c)).length;
  const items: TabItem<Filter>[] = (['all', 'leads', 'notLeads'] as const).map((id) => ({
    id,
    label: `${t(`aiCalls.filters.${id}`)} ${count(id)}`,
  }));

  const outcome = (c: Call) => {
    if (c.kind === 'lead')
      return t('aiCalls.outcome.lead', {
        name: c.name,
        topic: t(`aiCalls.topic.${c.topic}`),
        when: t(`aiCalls.timeOfDay.${c.when}`),
      });
    if (c.kind === 'existing') return t('aiCalls.outcome.existing', { name: c.name });
    return t(`aiCalls.outcome.${c.kind}`);
  };

  return (
    <>
      <Tabs
        items={items}
        value={filter}
        onChange={setFilter}
        label={t('aiCalls.filtersLabel')}
        idPrefix="calls"
      />
      <div role="tabpanel" id="calls-panel" aria-labelledby={`calls-tab-${filter}`}>
        <ul className={styles.list}>
          {shown.map((c) => (
            <li key={c.id}>
              <Card className={styles.card}>
                <div className={styles.head}>
                  <h3 className={styles.when}>
                    {c.date === today ? t('aiCalls.today') : t('aiCalls.yesterday')} {c.time}
                  </h3>
                  {isLead(c) ? (
                    <Badge tone="success">
                      <Check size={12} aria-hidden="true" />
                      {t('aiCalls.genuine')}
                    </Badge>
                  ) : (
                    <Badge>
                      <X size={12} aria-hidden="true" />
                      {t('aiCalls.notLead')}
                    </Badge>
                  )}
                </div>
                <ul className={styles.lines}>
                  <li>
                    {c.seconds === null
                      ? t('aiCalls.afterHours')
                      : t('aiCalls.length', { time: clock(c.seconds) })}
                  </li>
                  <li>{t('aiCalls.caller', { number: `+91 ••••• •${c.maskedTail}` })}</li>
                  <li>
                    {t('aiCalls.language', {
                      language: c.language ? t(`aiCalls.languages.${c.language}`) : '—',
                    })}
                  </li>
                  <li>{formatDate(c.date, lang)}</li>
                </ul>
                <p className={styles.outcome}>{outcome(c)}</p>
                {c.hasTranscript && (
                  <div className={styles.buttons}>
                    <Button onClick={() => setReading(c.id)}>{t('aiCalls.transcript.open')}</Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </div>
      {reading && <TranscriptSheet callId={reading} onClose={() => setReading(null)} />}
    </>
  );
}
