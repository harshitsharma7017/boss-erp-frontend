import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Crown } from 'lucide-react';
import { BADGE_IDS, type BadgeId } from '@contract';
import { Avatar, Badge, Card, Tabs, type TabItem } from '../../../components/ui/ui';
import { Page } from '../../../components/ui/Page';
import { formatDate, todayIst } from '../../../lib/dates';
import { badgeName } from '../../../lib/badges';
import { ProgressBar } from '../../../preview/ui/forms';
import { levelProgress } from './levelProgress';
import { useLevels } from './levelsQueries';
import styles from './Levels.module.css';

const isBadge = (id: string | null): id is BadgeId => BADGE_IDS.includes(id as BadgeId);

type Period = 'month' | 'allTime';

/** Level and XP, how XP is earned, recent XP and a first-name leaderboard, from GET /members/me/levels. */
export default function LevelsPage() {
  const { t, i18n } = useTranslation('preview');
  const { t: tMain } = useTranslation();
  const query = useLevels();
  const data = query.data;
  const [period, setPeriod] = useState<Period>('month');
  if (!data) {
    return (
      <Page title={t('levels.title')}>
        {query.isError ? (
          <p role="alert">{t('common.loadError')}</p>
        ) : (
          <p className={styles.muted}>{t('common.loading')}</p>
        )}
      </Page>
    );
  }
  const nf = new Intl.NumberFormat(i18n.language);
  const lang = i18n.language;
  const today = todayIst();
  const board = data.leaderboard[period];
  // The caller's own row is in `entries` when in the top ten, else in `you` (shown after the list).
  const rows = [...board.entries, ...(board.you ? [board.you] : [])];
  // Mood board podium: the first three places, when at least three members are ranked.
  const podium = board.entries.length >= 3 ? board.entries.slice(0, 3) : [];
  const rest = rows.slice(podium.length);
  const items: TabItem<Period>[] = [
    { id: 'month', label: t('levels.board.month') },
    { id: 'allTime', label: t('levels.board.allTime') },
  ];
  const bar = levelProgress(data, t, nf);

  return (
    <Page title={t('levels.title')}>
      <div className={styles.page}>
        <section className={styles.levelCard} aria-labelledby="level-name">
          <h2 id="level-name" className={styles.levelName}>
            {t('levels.level', { level: data.level })}
          </h2>
          <p className={styles.xpTotal}>{t('levels.xp', { xp: nf.format(data.xp) })}</p>
          <ProgressBar
            label={t('levels.progress')}
            value={bar.value}
            max={bar.max}
            text={bar.text}
          />
          <p className={styles.xpNext}>{bar.text}</p>
        </section>

        <Card as="section" className={styles.section} aria-labelledby="board-title">
          <h2 id="board-title" className={styles.h2}>
            {t('levels.board.title')}
          </h2>
          <Tabs
            items={items}
            value={period}
            onChange={setPeriod}
            label={t('levels.board.tabsLabel')}
            idPrefix="board"
          />
          <div role="tabpanel" id="board-panel" aria-labelledby={`board-tab-${period}`}>
            {rows.length === 0 ? (
              <p className={styles.muted}>{t('levels.board.empty')}</p>
            ) : (
              <>
                {podium.length > 0 && (
                  <ol className={styles.podium}>
                    {podium.map((e, i) => {
                      const name = e.firstName ?? t('levels.board.hidden');
                      return (
                        <li key={`${e.rank}-${e.you}`} className={styles.place} data-place={i + 1}>
                          <span className={styles.placeAvatar}>
                            {i === 0 && (
                              <Crown className={styles.crown} size={22} aria-hidden="true" />
                            )}
                            <Avatar name={name} xl={i === 0} large={i !== 0} />
                            <span className={styles.placeRank}>{e.rank}</span>
                          </span>
                          <span className={styles.placeName}>
                            {name}
                            {e.you && (
                              <span className={styles.you}>
                                <Badge tone="dark">{t('levels.board.you')}</Badge>
                              </span>
                            )}
                          </span>
                          <span className={styles.placeXp}>
                            {t('levels.xp', { xp: nf.format(e.xp) })}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
                {rest.length > 0 && (
                  <ol className={styles.rows} start={podium.length + 1}>
                    {rest.map((e) => {
                      const name = e.firstName ?? t('levels.board.hidden');
                      return (
                        <li
                          key={`${e.rank}-${e.you}`}
                          className={`${styles.row} ${e.you ? styles.me : ''}`}
                        >
                          <span className={styles.who}>
                            <span className={styles.rank}>{e.rank}</span>
                            <Avatar name={name} />
                            <span className={styles.rowText}>
                              <span>
                                {name}
                                {e.you && (
                                  <span className={styles.you}>
                                    <Badge tone="dark">{t('levels.board.you')}</Badge>
                                  </span>
                                )}
                              </span>
                              {period === 'allTime' && (
                                <span className={styles.muted}>
                                  {t('levels.level', { level: e.level })}
                                </span>
                              )}
                            </span>
                          </span>
                          <span className={styles.plus}>
                            {t('levels.xp', { xp: nf.format(e.xp) })}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </>
            )}
          </div>
          {data.ranking === 'opted_out' && (
            <p className={styles.foot}>{t('levels.board.optedOut')}</p>
          )}
          {data.ranking === 'unranked' && (
            <p className={styles.foot}>{t('levels.board.unranked')}</p>
          )}
          <p className={styles.foot}>{t('levels.board.footnote')}</p>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="rules-title">
          <h2 id="rules-title" className={styles.h2}>
            {t('levels.rules.title')}
          </h2>
          <ul className={styles.rows}>
            {data.rules.map((r) => (
              <li key={r.id} className={styles.row}>
                <span>
                  {t(`levels.rules.${r.id}`, { n: r.perDay ?? r.perWeek })}
                  {!r.available && (
                    <span className={styles.muted}> · {t('levels.rules.unavailable')}</span>
                  )}
                </span>
                <span className={styles.plus}>+{r.xp}</span>
              </li>
            ))}
          </ul>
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
                    {e.source === 'badge' && isBadge(e.badgeId)
                      ? t('levels.recent.badge', { name: badgeName(t, e.badgeId) })
                      : e.source === 'meal'
                        ? t('levels.recent.meal', {
                            slot: tMain(`diet.slots.${e.mealSlot ?? 'custom'}`),
                          })
                        : t(`levels.recent.${e.source}`)}
                  </span>
                  <span className={styles.muted}>
                    {e.date === today ? t('levels.recent.today') : formatDate(e.date, lang)}
                  </span>
                </span>
                <span className={styles.plus}>+{e.xp} XP</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  );
}
