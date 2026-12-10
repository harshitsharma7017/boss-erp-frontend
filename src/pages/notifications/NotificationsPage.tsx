import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { NotificationDto, NotificationsResponse } from '@contract';
import { Loading } from '../../components/Loading';
import { api } from '../../lib/api';
import { formatDay, formatSegments } from '../../lib/dates';
import { UNREAD_KEY } from '../../lib/notifications';
import styles from './Notifications.module.css';
import { PushOptIn } from './PushOptIn';

const LIST_KEY = ['notifications', 'list'] as const;

type Translate = ReturnType<typeof useTranslation>['t'];

/** The in-app text is rendered from i18n by event type; the server only sends the data. */
function renderText(n: NotificationDto, t: Translate, lang: string): string {
  if (n.type === 'shift_changed') {
    const p = n.payload;
    const day = formatDay(p.date, lang, 'long');
    if (p.cause === 'shift_type') {
      return t('notifications.shift_type', { shift: t(`shift.${p.shiftCode ?? 'CUSTOM'}`), day });
    }
    if (p.shiftCode === null) return t('notifications.shift_cleared', { day });
    const times = p.segments.length > 0 ? ` ${formatSegments(p.segments)}` : '';
    return t('notifications.shift_changed', { day, shift: `${t(`shift.${p.shiftCode}`)}${times}` });
  }
  if (n.type === 'request_approved' || n.type === 'request_declined') {
    const p = n.payload;
    const base = t(`notifications.${n.type}`, {
      type: t(`requests.types.${p.requestType}`).toLowerCase(),
      day: formatDay(p.date, lang, 'long'),
    });
    return p.note ? `${base} ${t('notifications.withNote', { note: p.note })}` : base;
  }
  return t('notifications.other');
}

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

  return (
    <div className={styles.page}>
      <h1>{t('notifications.title')}</h1>
      <PushOptIn />
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('notifications.loadError')}</p>}
      {query.data && (
        <>
          {unread > 0 && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => markAll.mutate()}
              disabled={markAll.isPending}
            >
              {t('notifications.markAllRead')}
            </button>
          )}
          {items.length === 0 && <p>{t('notifications.empty')}</p>}
          <ul className={styles.list}>
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={`${styles.item} ${n.readAt ? '' : styles.unread}`}
                  onClick={() => !n.readAt && markRead.mutate(n.id)}
                >
                  <span>{renderText(n, t, i18n.language)}</span>
                  {!n.readAt && <span className={styles.dot}>{t('notifications.unread')}</span>}
                </button>
              </li>
            ))}
          </ul>
          {query.hasNextPage && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => void query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {t('notifications.loadMore')}
            </button>
          )}
        </>
      )}
    </div>
  );
}
