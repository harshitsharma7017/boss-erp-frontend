import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, MessagesSquare, Plus } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Button, Card, EmptyState, Tabs } from '../../components/ui/ui';
import { ChallengeStorySheet } from './ChallengeStorySheet';
import { PostRow } from './PostRow';
import { StaffComposer } from './StaffComposer';
import { StoriesPanel } from './StoriesPanel';
import { useAdminPosts, type PostTab } from './communityQueries';
import styles from './Community.module.css';

const TABS: PostTab[] = ['all', 'published', 'hidden', 'deleted', 'removed'];

/** `/admin/community`: every post in any status, plus the active stories. Owner and admin only. */
export function CommunityPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<PostTab>('all');
  const query = useAdminPosts(tab);
  const [composer, setComposer] = useState<'post' | 'challenge' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const done = (m: string) => {
    setMessage(m);
    requestAnimationFrame(() => statusRef.current?.focus());
  };
  const posts = query.data?.pages.flatMap((p) => p.posts) ?? [];
  return (
    <Page
      icon={MessagesSquare}
      title={t('community.title')}
      subtitle={t('community.subtitle')}
      actions={
        <>
          <Button icon={ImagePlus} onClick={() => setComposer('challenge')}>
            {t('community.newChallenge')}
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => setComposer('post')}>
            {t('community.newPost')}
          </Button>
        </>
      }
    >
      <p ref={statusRef} tabIndex={-1} role="status" className={styles.hint}>
        {message}
      </p>
      <Tabs<PostTab>
        label={t('community.tabsLabel')}
        idPrefix="community"
        value={tab}
        onChange={setTab}
        scroll
        items={TABS.map((id) => ({ id, label: t(`community.tabs.${id}`) }))}
      />
      <div role="tabpanel" id="community-panel" aria-labelledby={`community-tab-${tab}`}>
        {query.isPending && (
          <Card>
            <EmptyState title={t('app.loading')} />
          </Card>
        )}
        {query.isError && (
          <Card>
            <EmptyState icon={MessagesSquare} title={t('community.loadError')}>
              <Button onClick={() => void query.refetch()}>{t('common.retry')}</Button>
            </EmptyState>
          </Card>
        )}
        {query.data && posts.length === 0 && (
          <Card>
            <EmptyState icon={MessagesSquare} title={t('community.empty')} />
          </Card>
        )}
        {posts.length > 0 && (
          <ul className={styles.list}>
            {posts.map((p) => (
              <PostRow key={p.id} post={p} />
            ))}
          </ul>
        )}
        {query.hasNextPage && (
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {t('community.loadMore')}
          </Button>
        )}
      </div>
      <StoriesPanel />
      <StaffComposer open={composer === 'post'} onClose={() => setComposer(null)} onDone={done} />
      <ChallengeStorySheet
        open={composer === 'challenge'}
        onClose={() => setComposer(null)}
        onDone={done}
      />
    </Page>
  );
}
