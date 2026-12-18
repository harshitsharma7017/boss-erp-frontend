import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Card, Tabs, type TabItem } from '../../../components/ui/ui';
import { Page } from '../../../components/ui/Page';
import { useAuth } from '../../../lib/auth';
import { formatDate, todayIst } from '../../../lib/dates';
import { badgeName } from '../../../preview/data/badges';
import { ProgressBar } from '../../../preview/ui/forms';
import { PreviewNotice } from '../../../preview/ui/PreviewNotice';
import { eventDate, type BoardEntry } from './demoData';
import { useLevels } from './levelsQueries';
import styles from './Levels.module.css';

type Board = 'month' | 'allTime';

/** Level and XP, how XP is earned (sample rules), recent XP and a first-name leaderboard. Sample data. */
export default function LevelsPage() {
  const { t, i18n } = useTranslation('preview');
  const { user } = useAuth();
  const data = useLevels().data;
  const [board, setBoard] = useState<Board>('month');
  if (!data) return null;
  const nf = new Intl.NumberFormat(i18n.language);
  const lang = i18n.language;
  const today = todayIst();

  // The signed-in member's row is marked "You"; when their first name is not on the board, they go in at rank 2.
  const entries: (BoardEntry & { me?: boolean })[] = data.leaderboard[board].map((e) => ({ ...e }));
  const own = entries.find((e) => e.name.toLowerCase() === (user?.firstName ?? '').toLowerCase());
  if (own) own.me = true;
  else if (user)
    entries.splice(1, 0, {
      name: user.firstName,
      xp: board === 'month' ? data.you.month : data.you.allTime,
      ...(board === 'allTime' ? { level: data.you.level } : {}),
      me: true,
    });

  const items: TabItem<Board>[] = [
    { id: 'month', label: t('levels.board.month') },
    { id: 'allTime', label: t('levels.board.allTime') },
  ];
  const next = t('levels.toNext', {
    xp: nf.format(data.nextLevelXp - data.xp),
    level: data.level + 1,
  });

  return (
    <Page title={t('levels.title')}>
      <div className={styles.page}>
        <PreviewNotice />
        <section className={styles.levelCard} aria-labelledby="level-name">
          <h2 id="level-name" className={styles.levelName}>
            {t('levels.level', { level: data.level })}
          </h2>
          <p className={styles.xpTotal}>{t('levels.xp', { xp: nf.format(data.xp) })}</p>
          <ProgressBar
            label={t('levels.progress')}
            value={data.xp}
            max={data.nextLevelXp}
            text={next}
          />
          <p className={styles.xpNext}>{next}</p>
        </section>

        <Card as="section" className={styles.section} aria-labelledby="rules-title">
          <h2 id="rules-title" className={styles.h2}>
            {t('levels.rules.title')}
          </h2>
          <ul className={styles.rows}>
            {data.rules.map((r) => (
              <li key={r.id} className={styles.row}>
                <span>{t(`levels.rules.${r.id}`, { n: r.perDay })}</span>
                <span className={styles.plus}>+{r.xp}</span>
              </li>
            ))}
          </ul>
          <p className={styles.foot}>{t('levels.rules.sample')}</p>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="recent-title">
          <h2 id="recent-title" className={styles.h2}>
            {t('levels.recent.title')}
          </h2>
          <ul className={styles.rows}>
            {data.recent.map((e) => (
              <li key={e.id} className={styles.row}>
                <span className={styles.rowText}>
                  <span>
                    {e.reason === 'badge' && e.badge
                      ? t('levels.recent.badge', { name: badgeName(t, e.badge) })
                      : t(`levels.recent.${e.reason}`)}
                  </span>
                  <span className={styles.muted}>
                    {e.daysAgo === 0
                      ? t('levels.recent.today')
                      : formatDate(eventDate(e, today), lang)}
                  </span>
                </span>
                <span className={styles.plus}>+{e.xp} XP</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="board-title">
          <h2 id="board-title" className={styles.h2}>
            {t('levels.board.title')}
          </h2>
          <Tabs
            items={items}
            value={board}
            onChange={setBoard}
            label={t('levels.board.tabsLabel')}
            idPrefix="board"
          />
          <div role="tabpanel" id="board-panel" aria-labelledby={`board-tab-${board}`}>
            <ol className={styles.rows}>
              {entries.map((e, i) => (
                <li key={e.name + i} className={`${styles.row} ${e.me ? styles.me : ''}`}>
                  <span className={styles.who}>
                    <span className={styles.rank}>{i + 1}</span>
                    <Avatar name={e.name} />
                    <span className={styles.rowText}>
                      <span>
                        {e.name}
                        {e.me && (
                          <span className={styles.you}>
                            <Badge tone="dark">{t('levels.board.you')}</Badge>
                          </span>
                        )}
                      </span>
                      {e.level !== undefined && (
                        <span className={styles.muted}>
                          {t('levels.level', { level: e.level })}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className={styles.plus}>{t('levels.xp', { xp: nf.format(e.xp) })}</span>
                </li>
              ))}
            </ol>
          </div>
          <p className={styles.foot}>{t('levels.board.footnote')}</p>
        </Card>
      </div>
    </Page>
  );
}
