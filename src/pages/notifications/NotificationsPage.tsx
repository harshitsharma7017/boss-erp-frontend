import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { NotificationsResponse } from '@contract';
import { Bell, CheckCheck } from 'lucide-react';
import type { NotificationDto } from '@contract';
import { CountBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageBody, PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { api } from '../../lib/api';
import { UNREAD_KEY } from '../../lib/notifications';
import { renderNotificationText as renderText } from '../../lib/notificationText';
import styles from './Notifications.module.css';
import { PushOptIn } from './PushOptIn';

const CATEGORIES: { key: string; types: NotificationDto['type'][] }[] = [
  { key: 'shifts', types: ['shift_changed'] },
  { key: 'requests', types: ['request_approved', 'request_declined'] },
  { key: 'matching', types: ['buddy_invite', 'buddy_match'] },
  { key: 'community', types: ['booking_reminder', 'comment_on_post'] },
];

const LIST_KEY = ['notifications', 'list'] as const;

/** T5: notifications for trainers and members. Tapping an item marks it read. */
export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: LIST_KEY,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api<NotificationsResponse>(
        `/notifications?limit=20${pageParam ? `&cursor=${pageParam}` : ''}`,
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: LIST_KEY });
    void queryClient.invalidateQueries({ queryKey: UNREAD_KEY });
  };
  const markRead = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: refresh,
  });
  const markAll = useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'POST' }),
    onSuccess: refresh,
  });

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = query.data?.pages[0]?.unreadCount ?? 0;
  // Groups appear only when they have items; future categories join this map as their events ship.
  const groups = CATEGORIES.map((c) => ({
    ...c,
    items: items.filter((n) => c.types.includes(n.type)),
  })).filter((g) => g.items.length > 0);
  const other = items.filter((n) => !CATEGORIES.some((c) => c.types.includes(n.type)));
  if (other.length > 0) groups.push({ key: 'other', types: [], items: other });

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitle')}
        actions={
          unread > 0 && (
            <Button icon={CheckCheck} onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              {t('notifications.markAllRead')}
            </Button>
          )
        }
      />
      <PageBody>
        <PushOptIn />
        {query.isPending && <Skeleton rows={3} height={80} />}
        {query.isError && (
          <ErrorState message={t('notifications.loadError')} onRetry={() => void query.refetch()} />
        )}
        {query.data && items.length === 0 && (
          <EmptyState icon={Bell} title={t('notifications.empty')} />
        )}
        <div className={styles.groups}>
          {groups.map((g) => {
            const groupUnread = g.items.filter((n) => !n.readAt).length;
            return (
              <Card key={g.key} aria-labelledby={`group-${g.key}`}>
                <CardHeader
                  headingId={`group-${g.key}`}
                  title={t(`notifications.groups.${g.key}`)}
                  action={
                    <CountBadge
                      count={groupUnread}
                      label={t('notifications.groupUnread', { count: groupUnread })}
                    />
                  }
                />
                <ul className={styles.list}>
                  {g.items.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        className={`${styles.item} ${n.readAt ? '' : styles.unread}`}
                        onClick={() => !n.readAt && markRead.mutate(n.id)}
                      >
                        <span>{renderText(n, t, i18n.language)}</span>
                        {!n.readAt && (
                          <span className={styles.dot}>{t('notifications.unread')}</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
        {query.hasNextPage && (
          <div>
            <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
              {t('notifications.loadMore')}
            </Button>
          </div>
        )}
      </PageBody>
    </>
  );
}
