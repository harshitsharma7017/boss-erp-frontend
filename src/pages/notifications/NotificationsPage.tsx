import { Suspense } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { NotificationDto, NotificationsResponse } from '@contract';
import {
  ArrowLeftRight,
  Bell,
  CheckCheck,
  CalendarCheck,
  CalendarClock,
  IdCard,
  MessageCircle,
  ShieldAlert,
  ChevronRight,
  UserPlus,
  Users,
} from 'lucide-react';
import { Loading } from '../../components/Loading';
import { previewEnabled } from '../../preview/flag';
import { previewLazy } from '../../preview/previewLazy';
import { Page } from '../../components/ui/Page';
import { Button, Card, EmptyState } from '../../components/ui/ui';
import { api } from '../../lib/api';
import { formatDate, formatDay, formatSegments } from '../../lib/dates';
import { sessionWhen } from '../member/buddy/buddyLabels';
import { useShiftName } from '../../lib/shiftCatalog';
import { UNREAD_KEY } from '../../lib/notifications';
import styles from './Notifications.module.css';
import { PushOptIn } from './PushOptIn';

// Sample alerts for what is coming (preview). The test is inline so a production build drops the chunk.
const SampleAlerts =
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1'
    ? previewLazy(() => import('./sample/SampleAlerts'))
    : null;

const LIST_KEY = ['notifications', 'list'] as const;

type Translate = ReturnType<typeof useTranslation>['t'];

/** The in-app text is rendered from i18n by event type; the server only sends the data. */
function renderText(
  n: NotificationDto,
  t: Translate,
  lang: string,
  shiftName: (code: string) => string,
): string {
  if (n.type === 'shift_changed') {
    const p = n.payload;
    const day = formatDay(p.date, lang, 'long');
    if (p.cause === 'shift_type') {
      return t('notifications.shift_type', { shift: shiftName(p.shiftCode ?? 'CUSTOM'), day });
    }
    if (p.shiftCode === null) return t('notifications.shift_cleared', { day });
    const times = p.segments.length > 0 ? ` ${formatSegments(p.segments)}` : '';
    return t('notifications.shift_changed', { day, shift: `${shiftName(p.shiftCode)}${times}` });
  }
  if (n.type === 'request_approved' || n.type === 'request_declined') {
    const p = n.payload;
    const base = t(`notifications.${n.type}`, {
      type: t(`requests.types.${p.requestType}`).toLowerCase(),
      day: formatDay(p.date, lang, 'long'),
    });
    return p.note ? `${base} ${t('notifications.withNote', { note: p.note })}` : base;
  }
  if (n.type === 'buddy_invite' || n.type === 'buddy_match') {
    return t(`notifications.${n.type}`, { name: n.payload.firstName });
  }
  if (n.type === 'booking_created' || n.type === 'booking_cancelled') {
    return t(`notifications.${n.type}`, {
      name: n.payload.firstName,
      when: sessionWhen(n.payload.date, n.payload.startTime, lang),
    });
  }
  if (n.type === 'booking_reminder') {
    return t(`notifications.booking_reminder_${n.payload.kind}`, {
      name: n.payload.firstName,
      when: sessionWhen(n.payload.date, n.payload.startTime, lang),
    });
  }
  if (n.type === 'comment_on_post') {
    return t(`notifications.comment_on_post_${n.payload.kind}`, { name: n.payload.firstName });
  }
  if (n.type === 'content_moderated') {
    return t(`notifications.content_moderated_${n.payload.targetType}`);
  }
  if (n.type === 'renewal_reminder') {
    // The text comes from the stage; there are no amounts in the payload.
    return t(`notifications.renewal_reminder_${n.payload.stage}`, {
      plan: n.payload.planName,
      date: formatDate(n.payload.endDate, lang),
    });
  }
  if (n.type === 'level_up') {
    return t('notifications.level_up', { level: n.payload.level });
  }
  if (n.type === 'absence_member') {
    return t('notifications.absence_member', { count: n.payload.daysAway });
  }
  if (n.type === 'absence_client') {
    return t('notifications.absence_client', {
      name: n.payload.firstName,
      count: n.payload.daysAway,
    });
  }
  return t('notifications.other');
}

/** Where a tap on a Gym Buddy notification goes. Other types stay in the list. */
function buddyLink(n: NotificationDto): string | null {
  if (n.type === 'buddy_invite') return '/member/buddy/invites';
  if (n.type === 'buddy_match') return `/member/buddy/matches/${n.payload.matchId}`;
  if (n.type.startsWith('booking_')) return '/member/book';
  return null;
}

/** Where a tap on a Community notification goes: the post, with the comments sheet open. */
function communityLink(n: NotificationDto): string | null {
  if (n.type !== 'comment_on_post') return null;
  const { postId, commentId } = n.payload;
  return `/member/feed/posts/${postId}?comments=1&focus=${commentId}`;
}

/** A renewal reminder opens the member's Membership page. */
function membershipLink(n: NotificationDto): string | null {
  return n.type === 'renewal_reminder' ? '/member/membership' : null;
}

const isCommunity = (n: NotificationDto) =>
  n.type === 'comment_on_post' || n.type === 'content_moderated';

/** T5: notifications for trainers and members. Tapping an item marks it read. */
/** Unread dot colour by category (v3): shift changes amber, requests blue, buddy and community gold. */
function categoryOf(type: NotificationDto['type']): 'catShift' | 'catRequest' | 'catSocial' {
  if (type === 'shift_changed' || type === 'renewal_reminder') return 'catShift';
  if (type === 'request_approved' || type === 'request_declined') return 'catRequest';
  return 'catSocial';
}

export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const shiftName = useShiftName();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
    <Page
      title={t('notifications.title')}

      actions={
        unread > 0 && (
          <Button
            icon={CheckCheck}
            compact
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
          >
            {t('notifications.markAllRead')}
          </Button>
        )
      }
    >
      <PushOptIn />
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('notifications.loadError')}</p>}
      {query.data && (
        <>
          {items.length === 0 && (
            <Card>
              <EmptyState icon={Bell} title={t('notifications.empty')} />
            </Card>
          )}
          <ul className={styles.list}>
            {items.map((n) => {
              const Icon =
                n.type === 'shift_changed'
                  ? CalendarClock
                  : n.type === 'buddy_invite'
                    ? UserPlus
                    : n.type === 'buddy_match'
                      ? Users
                      : n.type.startsWith('booking_')
                        ? CalendarCheck
                        : n.type === 'comment_on_post'
                          ? MessageCircle
                          : n.type === 'content_moderated'
                            ? ShieldAlert
                            : n.type === 'renewal_reminder'
                              ? IdCard
                              : ArrowLeftRight;
              const link = buddyLink(n) ?? communityLink(n) ?? membershipLink(n);
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`${styles.item} ${n.readAt ? '' : styles.unread}`}
                    onClick={() => {
                      if (!n.readAt) markRead.mutate(n.id);
                      if (link) void navigate(link);
                    }}
                  >
                    <span className={styles.icon}>
                      <Icon size={16} aria-hidden="true" />
                      {!n.readAt && (
                        <span
                          className={`${styles.catDot} ${styles[categoryOf(n.type)]}`}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className={styles.text}>
                      {isCommunity(n) ? (
                        <span className={styles.group}>{t('notifications.groupCommunity')}</span>
                      ) : n.type === 'renewal_reminder' ? (
                        <span className={styles.group}>{t('notifications.groupMembership')}</span>
                      ) : (
                        link && (
                          <span className={styles.group}>{t('notifications.groupBuddy')}</span>
                        )
                      )}
                      {renderText(n, t, i18n.language, shiftName)}
                    </span>
                    <span className={styles.when}>
                      {formatDay(n.createdAt.slice(0, 10), i18n.language)}
                    </span>
                    {!n.readAt && <span className="sr-only">{t('notifications.unread')}</span>}
                    {link && (
                      <ChevronRight size={16} aria-hidden="true" className={styles.chevron} />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {query.hasNextPage && (
            <Button
              className={styles.more}
              onClick={() => void query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {t('notifications.loadMore')}
            </Button>
          )}
        </>
      )}
      {SampleAlerts && previewEnabled() && (
        <Suspense fallback={null}>
          <SampleAlerts />
        </Suspense>
      )}
    </Page>
  );
}
