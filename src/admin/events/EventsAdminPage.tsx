import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, CalendarDays, Pencil, Plus } from 'lucide-react';
import type { AdminEvent, AdminEventScope } from '@contract';
import { Loading } from '../../components/Loading';
import { Sheet } from '../../components/Sheet';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card, EmptyState, Tabs } from '../../components/ui/ui';
import { todayIst } from '../../lib/dates';
import { useEventWhen } from '../../pages/member/events/eventWhen';
import { EventFormSheet } from './EventFormSheet';
import { useAdminEvents, useEventMutations } from './adminEventsQueries';
import formStyles from '../community/Community.module.css';
import styles from './EventsAdmin.module.css';

function CancelEventSheet({
  event,
  onClose,
  onDone,
}: {
  event: AdminEvent | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { cancel } = useEventMutations();
  const [reason, setReason] = useState('');
  return (
    <Sheet open={!!event} onClose={onClose} title={t('adminEvents.cancelSheet.title')} focusTitle>
      <form
        className={formStyles.form}
        onSubmit={(e) => {
          e.preventDefault();
          if (!event) return;
          cancel.mutate(
            { id: event.id, reason: reason.trim() || undefined },
            { onSuccess: () => (setReason(''), onDone()) },
          );
        }}
      >
        <p>
          <strong>{event?.title}</strong>
        </p>
        <p className={formStyles.hint}>{t('adminEvents.cancelSheet.hint')}</p>
        <label className={formStyles.field}>
          {t('adminEvents.cancelSheet.reason')}
          <textarea
            className={formStyles.input}
            rows={2}
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {cancel.isError && (
          <p role="alert" className={formStyles.error}>
            {t('adminEvents.form.failed')}
          </p>
        )}
        <div className={formStyles.sheetActions}>
          <Button onClick={onClose}>{t('adminEvents.cancelSheet.keep')}</Button>
          <Button type="submit" variant="danger" disabled={cancel.isPending}>
            {t('adminEvents.cancelSheet.confirm')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Owner and admin: create, edit and cancel gym events. Members see them on Home and in Events. */
export function EventsAdminPage() {
  const { t } = useTranslation();
  const when = useEventWhen();
  const [scope, setScope] = useState<AdminEventScope>('upcoming');
  const [editing, setEditing] = useState<{ event: AdminEvent | null; key: number } | null>(null);
  const [cancelling, setCancelling] = useState<AdminEvent | null>(null);
  const [notice, setNotice] = useState('');
  const q = useAdminEvents(scope);
  const events = q.data?.pages.flatMap((p) => p.events) ?? [];
  const today = todayIst();

  return (
    <Page
      icon={CalendarDays}
      title={t('adminEvents.title')}
      subtitle={t('adminEvents.subtitle')}
      actions={
        <Button
          variant="primary"
          icon={Plus}
          compact
          onClick={() => setEditing({ event: null, key: Date.now() })}
        >
          {t('adminEvents.new')}
        </Button>
      }
    >
      <Tabs
        label={t('adminEvents.tabs.label')}
        idPrefix="events"
        value={scope}
        onChange={setScope}
        items={(['upcoming', 'past', 'cancelled'] as const).map((id) => ({
          id,
          label: t(`adminEvents.tabs.${id}`),
        }))}
      />
      <p role="status" className={styles.notice}>
        {notice}
      </p>
      <div id="events-panel" role="tabpanel" aria-labelledby={`events-tab-${scope}`}>
        {q.isPending && <Loading />}
        {q.isError && <p role="alert">{t('adminEvents.loadError')}</p>}
        {q.isSuccess && events.length === 0 && (
          <Card>
            <EmptyState icon={CalendarDays} title={t('adminEvents.empty')} />
          </Card>
        )}
        {events.length > 0 && (
          <ul className={styles.list}>
            {events.map((e) => (
              <li key={e.id}>
                <Card className={styles.row}>
                  {e.photo ? (
                    <img
                      className={styles.thumb}
                      src={e.photo.variants.thumb.url}
                      alt=""
                      width={64}
                      height={64}
                      loading="lazy"
                    />
                  ) : (
                    <span className={styles.thumb} aria-hidden="true">
                      <CalendarDays size={20} />
                    </span>
                  )}
                  <div className={styles.info}>
                    <strong>{e.title}</strong>
                    <span>{when(e, today)}</span>
                    <span className={styles.muted}>
                      {e.location} · {t('adminEvents.by', { name: e.createdBy.firstName })}
                    </span>
                    {e.status === 'cancelled' && (
                      <span>
                        <Badge tone="critical">{t('events.cancelled')}</Badge>
                        {e.cancelReason && <span className={styles.muted}> {e.cancelReason}</span>}
                      </span>
                    )}
                  </div>
                  {scope === 'upcoming' && (
                    <div className={styles.actions}>
                      <Button
                        size="sm"
                        icon={Pencil}
                        aria-label={t('adminEvents.editLabel', { title: e.title })}
                        onClick={() => setEditing({ event: e, key: Date.now() })}
                      >
                        {t('adminEvents.edit')}
                      </Button>
                      <Button
                        size="sm"
                        icon={Ban}
                        aria-label={t('adminEvents.cancelLabel', { title: e.title })}
                        onClick={() => setCancelling(e)}
                      >
                        {t('adminEvents.cancelSheet.confirm')}
                      </Button>
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
        {q.hasNextPage && (
          <Button onClick={() => void q.fetchNextPage()} disabled={q.isFetchingNextPage}>
            {t('events.more')}
          </Button>
        )}
      </div>

      {editing && (
        <EventFormSheet
          key={editing.key}
          open
          event={editing.event}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice(t('adminEvents.saved'));
          }}
        />
      )}
      <CancelEventSheet
        event={cancelling}
        onClose={() => setCancelling(null)}
        onDone={() => {
          setCancelling(null);
          setNotice(t('adminEvents.cancelledToast'));
        }}
      />
    </Page>
  );
}
