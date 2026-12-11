import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import type { StoryGroup } from '@contract';
import { Avatar } from '../../../components/ui/ui';
import { NewStorySheet } from './NewStorySheet';
import { useStories } from './feedQueries';
import styles from './Stories.module.css';

/** Stories row (item 0 of the feed): add bubble, then challenge, mine and the others. Fixed height: no layout shift. */
export function StoriesRow({ onOpen }: { onOpen: (authorId: string) => void }) {
  const { t } = useTranslation();
  const stories = useStories();
  const [adding, setAdding] = useState(false);
  const groups = stories.data?.groups ?? [];
  const label = (g: StoryGroup) =>
    g.isChallenge
      ? t('feed.stories.challenge')
      : g.stories.some((s) => s.mine)
        ? t('feed.stories.you')
        : g.author.firstName;
  return (
    <section className={styles.row} aria-label={t('feed.stories.row')}>
      <ul className={styles.list}>
        <li>
          <button
            type="button"
            className={styles.bubble}
            aria-label={t('feed.stories.add')}
            onClick={() => setAdding(true)}
          >
            <span className={styles.addCircle}>
              <Plus size={22} aria-hidden="true" />
            </span>
            <span className={styles.label}>{t('feed.stories.yours')}</span>
          </button>
        </li>
        {stories.isPending &&
          [0, 1, 2].map((i) => (
            <li key={i} aria-hidden="true">
              <span className={styles.bubble}>
                <span className={styles.skel} />
              </span>
            </li>
          ))}
        {groups.map((g) => (
          <li key={g.author.id}>
            <button
              type="button"
              className={styles.bubble}
              aria-label={
                g.allSeen
                  ? `${t('feed.stories.viewer', { name: g.author.firstName })}, ${t('feed.stories.seen')}`
                  : t('feed.stories.viewer', { name: g.author.firstName })
              }
              onClick={() => onOpen(g.author.id)}
            >
              <span
                className={
                  g.isChallenge ? styles.ringChallenge : g.allSeen ? styles.ringSeen : styles.ring
                }
              >
                {g.stories[0] ? (
                  <img
                    src={g.stories[0].media.variants.thumb.url}
                    width={56}
                    height={56}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <Avatar name={g.author.firstName} />
                )}
              </span>
              <span className={styles.label}>{label(g)}</span>
            </button>
          </li>
        ))}
      </ul>
      <NewStorySheet open={adding} onClose={() => setAdding(false)} />
    </section>
  );
}
