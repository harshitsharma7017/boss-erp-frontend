import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card, Tabs, type TabItem } from '../../components/ui/ui';
import { formatDate, todayIst } from '../../lib/dates';
import { PreviewActionButton } from '../../preview/ui/PreviewActionSheet';
import { SampleTag } from '../../preview/ui/SampleTag';
import { useAbsences, useContacted, useToggleContacted } from './absenceQueries';
import type { Absence } from './demoData';
import styles from './Absences.module.css';

type TabId = 'away' | 'back';

/** Members who have missed three days in a row: who is away, who is back, and what the alert will do. Sample data. */
export default function AbsencesPage() {
  const { t, i18n } = useTranslation('preview');
  const data = useAbsences().data;
  const contacted = useContacted();
  const toggle = useToggleContacted();
  const [tab, setTab] = useState<TabId>('away');
  if (!data) return null;
  const lang = i18n.language;
  const today = todayIst();
  const items: TabItem<TabId>[] = [
    { id: 'away', label: t('absences.tabs.away') },
    { id: 'back', label: t('absences.tabs.back') },
  ];

  const sent = (a: Absence['alert']) => {
    const when = `${a.date === today ? t('absences.today') : formatDate(a.date, lang)} ${a.time}`;
    return a.to
      ? t('absences.sentTo', { when, to: a.to.join(` ${t('absences.and')} `) })
      : t('absences.sent', { when });
  };

  return (
    <Page title={t('absences.title')}>
      <div className={styles.page}>
        <div>
          <SampleTag />
        </div>
        <Card as="section" className={styles.rule} aria-labelledby="rule-title">
          <h2 id="rule-title" className={styles.h2}>
            {t('absences.rule.title')}
          </h2>
          <p className={styles.sub}>{t('absences.rule.body')}</p>
        </Card>
        <Tabs
          items={items}
          value={tab}
          onChange={setTab}
          label={t('absences.tabsLabel')}
          idPrefix="absences"
        />
        <div role="tabpanel" id="absences-panel" aria-labelledby={`absences-tab-${tab}`}>
          {tab === 'away' ? (
            <ul className={styles.list}>
              {data.away.map((a) => {
                const done = contacted.includes(a.id);
                return (
                  <li key={a.id}>
                    <Card className={styles.card}>
                      <div className={styles.head}>
                        <h3 className={styles.name}>{a.name}</h3>
                        {done && (
                          <Badge tone="success">
                            <Check size={12} aria-hidden="true" />
                            {t('absences.contacted')}
                          </Badge>
                        )}
                      </div>
                      <ul className={styles.lines}>
                        <li>
                          {a.lastVisit
                            ? t('absences.lastVisit', { date: formatDate(a.lastVisit, lang) })
                            : t('absences.neverVisited', { date: formatDate(a.since, lang) })}
                        </li>
                        <li>{t('absences.daysAway', { count: a.daysAway })}</li>
                        <li>{t('absences.trainer', { name: a.trainer })}</li>
                        <li>{t('absences.alert', { text: sent(a.alert) })}</li>
                      </ul>
                      <div className={styles.buttons}>
                        <PreviewActionButton what={t('absences.whatsappWhat', { name: a.name })}>
                          {t('absences.remind')}
                        </PreviewActionButton>
                        <Button aria-pressed={done} onClick={() => toggle.mutate(a.id)}>
                          {done ? t('absences.undoContacted') : t('absences.markContacted')}
                        </Button>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className={styles.list}>
              {data.back.map((b) => (
                <li key={b.id}>
                  <Card className={styles.card}>
                    <h3 className={styles.name}>{b.name}</h3>
                    <ul className={styles.lines}>
                      <li>
                        {t('absences.backOn', {
                          date: formatDate(b.backOn, lang),
                          count: b.daysAway,
                        })}
                      </li>
                      <li>{t('absences.trainer', { name: b.trainer })}</li>
                    </ul>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className={styles.note}>
          {t('absences.footnote')} <Link to="/admin/renewals">{t('absences.renewalsLink')}</Link>
        </p>
      </div>
    </Page>
  );
}
