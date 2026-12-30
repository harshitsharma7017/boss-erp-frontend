import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Trophy } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Card, EmptyState, Tabs, type TabItem } from '../../../components/ui/ui';
import { formatDate, todayIst } from '../../../lib/dates';
import { SampleTag } from '../../../preview/ui/SampleTag';
import { demoChallenges, type Challenge, type ChallengeStatus } from './demoData';
import styles from './Challenges.module.css';

const TABS: ChallengeStatus[] = ['active', 'upcoming', 'completed'];
const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

function ChallengeCard({ challenge, today }: { challenge: Challenge; today: string }) {
  const { t, i18n } = useTranslation();
  const { icon: Icon, status, target, current } = challenge;
  const number = new Intl.NumberFormat(i18n.language);
  const shown = Math.min(current, target);
  const counts = `${number.format(shown)} / ${number.format(target)}`;
  const unit = t(`challenges.units.${challenge.unit}`);
  const goal = `${number.format(target)} ${unit}`;
  const left = daysBetween(today, challenge.endsOn);
  return (
    <li className={styles.card}>
      <span className={styles.tile} aria-hidden="true">
        <Icon size={22} />
      </span>
      <div className={styles.body}>
        <h2 className={styles.title}>{challenge.title}</h2>
        {status !== 'upcoming' && (
          <div
            className={styles.bar}
            role="progressbar"
            aria-label={challenge.title}
            aria-valuemin={0}
            aria-valuemax={target}
            aria-valuenow={shown}
            aria-valuetext={t('challenges.progressText', {
              current: number.format(shown),
              target: goal,
            })}
          >
            <span className={styles.fill} style={{ '--ratio': shown / target } as CSSProperties} />
          </div>
        )}
        <div className={styles.meta}>
          {status === 'upcoming' ? (
            <>
              <span>{t('challenges.goal', { goal })}</span>
              <span>
                {t('challenges.startsIn', { count: daysBetween(today, challenge.startsOn) })}
              </span>
            </>
          ) : (
            <>
              <span>{counts}</span>
              <span>
                {status === 'completed'
                  ? t('challenges.completedOn', {
                      date: formatDate(challenge.completedOn ?? challenge.endsOn, i18n.language),
                    })
                  : left <= 0
                    ? t('challenges.endsToday')
                    : t('challenges.daysLeft', { count: left })}
              </span>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

/** Member challenges: Active, Upcoming and Completed. A preview page: demo data (demoData.ts), nothing here is actionable. */
export default function ChallengesPage({ challenges }: { challenges?: Challenge[] }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ChallengeStatus>('active');
  const [today] = useState(() => todayIst());
  const [all] = useState(() => challenges ?? demoChallenges(today));
  const items: TabItem<ChallengeStatus>[] = TABS.map((id) => ({
    id,
    label: t(`challenges.tabs.${id}`),
  }));
  const list = all.filter((c) => c.status === tab);
  return (
    <Page title={t('challenges.title')}>
      <div className={styles.page}>
        <SampleTag />
        <Tabs
          items={items}
          value={tab}
          onChange={setTab}
          label={t('challenges.tabsLabel')}
          idPrefix="challenges"
        />
        <div role="tabpanel" id="challenges-panel" aria-labelledby={`challenges-tab-${tab}`}>
          {list.length === 0 ? (
            <Card>
              <EmptyState icon={Trophy} title={t(`challenges.empty.${tab}`)} />
            </Card>
          ) : (
            <ul className={styles.list}>
              {list.map((c) => (
                <ChallengeCard key={c.id} challenge={c} today={today} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </Page>
  );
}
