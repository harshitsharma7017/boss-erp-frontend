import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card, Tabs, type TabItem } from '../../components/ui/ui';
import type { AwayRow } from '@contract';
import { formatDate, formatTime, todayIst } from '../../lib/dates';
import { useOutcome } from '../../preview/ui/outcome';
import { useAbsences, useSetContacted } from './absenceQueries';
import styles from './Absences.module.css';

type TabId = 'away' | 'back';

/** Members who have missed three days in a row: who is away, who is back, and what the alert did. */
export default function AbsencesPage() {
  const { t, i18n } = useTranslation('preview');
  const query = useAbsences();
  const data = query.data;
  const setContacted = useSetContacted();
  const outcome = useOutcome();
  const [tab, setTab] = useState<TabId>('away');
  if (!data) {
    return (
      <Page title={t('absences.title')}>
        {query.isError ? (
          <p role="alert">{t('common.loadError')}</p>
        ) : (
          <p className={styles.sub}>{t('common.loading')}</p>
        )}
      </Page>
    );
  }
  const lang = i18n.language;
  const today = data.today;
  const items: TabItem<TabId>[] = [
    { id: 'away', label: t('absences.tabs.away') },
    { id: 'back', label: t('absences.tabs.back') },
  ];

  const alertText = (a: AwayRow['alert']) => {
    if (a.status === 'skipped') return t('absences.alertSkipped');
    if (a.status === 'pending' || !a.at) return t('absences.alertPending');
    const day = todayIst(new Date(a.at));
    const when = `${day === today ? t('absences.today') : formatDate(day, lang)} ${formatTime(a.at, lang)}`;
    return t('absences.sentTo', {
      when,
      to: t(a.toTrainer ? 'absences.toBoth' : 'absences.toMember'),
    });
  };

  return (
    <Page title={t('absences.title')}>
      <div className={styles.page}>
        {outcome.view}
        {/* The rule is reference text: a quiet disclosure, so the lists come first on a phone. */}
        <details className={styles.rule}>
          <summary className={styles.ruleSummary}>{t('absences.rule.title')}</summary>
          <p className={styles.sub}>{t('absences.rule.body')}</p>
        </details>
        <Tabs
          items={items}
          value={tab}
          onChange={setTab}
          label={t('absences.tabsLabel')}
          idPrefix="absences"
        />
        <div role="tabpanel" id="absences-panel" aria-labelledby={`absences-tab-${tab}`}>
          {tab === 'away' && data.away.length === 0 && (
            <p className={styles.sub}>{t('absences.emptyAway')}</p>
          )}
          {tab === 'back' && data.back.length === 0 && (
            <p className={styles.sub}>{t('absences.emptyBack')}</p>
          )}
          {tab === 'away' ? (
            <ul className={styles.list}>
              {data.away.map((a) => {
                const done = a.contacted !== null;
                return (
                  <li key={a.member.id}>
                    <Card className={styles.card}>
                      <div className={styles.head}>
                        <h3 className={styles.name}>{a.member.firstName}</h3>
                        {a.contacted && (
                          <Badge tone="success">
                            <Check size={12} aria-hidden="true" />
                            {t('absences.contactedBy', { name: a.contacted.by.firstName })}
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
                        <li>
                          {a.trainer
                            ? t('absences.trainer', { name: a.trainer.firstName })
                            : t('absences.noTrainer')}
                        </li>
                        <li>{t('absences.alert', { text: alertText(a.alert) })}</li>
                      </ul>
                      <div className={styles.buttons}>
                        <Button
                          aria-pressed={done}
                          disabled={setContacted.isPending}
                          onClick={() =>
                            setContacted.mutate(
                              { memberId: a.member.id, contacted: !done },
                              outcome.report('saved'),
                            )
                          }
                        >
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
                <li key={b.member.id}>
                  <Card className={styles.card}>
                    <h3 className={styles.name}>{b.member.firstName}</h3>
                    <ul className={styles.lines}>
                      <li>
                        {t('absences.backOn', {
                          date: formatDate(b.backOn, lang),
                          count: b.daysAway,
                        })}
                      </li>
                      <li>
                        {b.trainer
                          ? t('absences.trainer', { name: b.trainer.firstName })
                          : t('absences.noTrainer')}
                      </li>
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
