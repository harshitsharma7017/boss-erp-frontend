import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  RENEWAL_STATES,
  type MembershipResponse,
  type RenewalRow,
  type RenewalState,
} from '@contract';
import { Loading } from '../../components/Loading';
import { RenewalBadge } from '../../components/MembershipBadges';
import { Page } from '../../components/ui/Page';
import { AnchorButton, Badge, Button, Card, EmptyState, Tabs } from '../../components/ui/ui';
import { formatDate, todayIst } from '../../lib/dates';
import { contactLinks } from '../../lib/phone';
import { RenewSheet } from './RenewSheet';
import { useRenewalCounts } from './renewalCount';
import { useLogContact, useRenewals } from './renewalsQueries';
import { useEndsText } from './useEndsText';
import styles from './Finance.module.css';

/** The IST calendar day of an ISO timestamp, as "Sat 12 Dec". */
const dayOf = (iso: string, lang: string) => formatDate(todayIst(new Date(iso)), lang);

/**
 * One member up for renewal. WhatsApp and SMS are plain links that open the staff member's own app with
 * the text filled in; the tap is logged, and a failed log never stops the link.
 */
function RenewalCard({
  row,
  onRenew,
}: {
  row: RenewalRow;
  onRenew: (opener: HTMLElement) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const endsText = useEndsText();
  const log = useLogContact();
  const { membership: m, member, lastReminder, lastContact } = row;
  const suspended = member.status === 'suspended';
  const text = t('renewals.messageText', {
    context: m.daysLeft < 0 ? 'ended' : undefined,
    name: member.firstName,
    plan: m.plan.name,
    date: formatDate(m.endDate, lang),
  });
  const links = contactLinks(member.phone, text);
  const contacted = (channel: 'whatsapp' | 'sms') => () =>
    log.mutate({ membershipId: m.id, channel });

  return (
    <Card as="li" className={styles.card}>
      <div className={styles.cardTop}>
        <Link className={styles.link} to={`/admin/members/${member.id}`}>
          {member.firstName}
        </Link>
        <span className={styles.badges}>
          <RenewalBadge renewal={m.renewal} />
          {suspended && (
            <Badge tone="dark">
              <UserX size={12} aria-hidden="true" />
              {t('users.statuses.suspended')}
            </Badge>
          )}
        </span>
      </div>
      <div className={styles.cardLine}>
        <span>
          {m.plan.modeName} · {m.plan.name}
        </span>
      </div>
      <div className={styles.cardLine}>
        <span>{t('members.endsOn', { date: formatDate(m.endDate, lang) })}</span>
        <span>{endsText(m.daysLeft)}</span>
      </div>
      <p className={styles.cardNote}>
        {lastReminder
          ? t('renewals.reminder.sent', {
              date: dayOf(lastReminder.at, lang),
              stage: t(`renewals.stage.${lastReminder.stage}`),
            })
          : t(suspended ? 'renewals.reminder.suspended' : 'renewals.reminder.none')}
      </p>
      <p className={styles.cardNote} role="status">
        {lastContact
          ? t(`renewals.contact.${lastContact.channel}`, {
              name: lastContact.by.firstName,
              date: dayOf(lastContact.at, lang),
            })
          : t('renewals.contact.none')}
      </p>
      {log.isError && (
        <p role="alert" className={styles.error}>
          {t('renewals.logFailed')}
        </p>
      )}
      <div className={styles.rowActions}>
        {links ? (
          <>
            <AnchorButton
              icon={MessageCircle}
              href={links.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('renewals.actions.whatsappFor', { name: member.firstName })}
              onClick={contacted('whatsapp')}
            >
              {t('renewals.actions.whatsapp')}
            </AnchorButton>
            <AnchorButton
              icon={MessageSquare}
              href={links.sms}
              aria-label={t('renewals.actions.smsFor', { name: member.firstName })}
              onClick={contacted('sms')}
            >
              {t('renewals.actions.sms')}
            </AnchorButton>
          </>
        ) : (
          <span className={styles.cardNote}>{t('renewals.noPhone')}</span>
        )}
        <Button
          variant="primary"
          icon={RefreshCw}
          aria-label={t('renewals.actions.renewFor', { name: member.firstName })}
          onClick={(e) => onRenew(e.currentTarget)}
        >
          {t('renewals.actions.renew')}
        </Button>
      </div>
    </Card>
  );
}

/** Owner and admin: who is due, overdue or lapsed, with one-tap WhatsApp and SMS links and Renew. */
export function RenewalsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const view: RenewalState = RENEWAL_STATES.find((v) => v === params.get('view')) ?? 'due';
  const list = useRenewals(view);
  const counts = useRenewalCounts(true).data;
  const [renewing, setRenewing] = useState<RenewalRow | null>(null);
  const [notice, setNotice] = useState('');
  const [overLimit, setOverLimit] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  // A saved renewal removes its row, so focus goes to the confirmation instead of the lost button.
  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  const closeRenew = () => {
    setRenewing(null);
    queueMicrotask(() => opener.current?.isConnected && opener.current.focus());
  };

  const rows = list.data?.rows ?? [];
  const saved = (name: string) => (r: MembershipResponse) => {
    setRenewing(null);
    setNotice(t('renewals.renewed', { name }));
    setOverLimit(
      r.warnings.includes('trainer_over_limit') ? (r.membership.trainer?.firstName ?? '') : null,
    );
  };

  return (
    <Page title={t('renewals.title')}>
      <Tabs<RenewalState>
        label={t('renewals.tabs.label')}
        idPrefix="renewals"
        items={RENEWAL_STATES.map((id) => {
          const label = t(`renewals.tabs.${id}`);
          const count = id === 'lapsed' ? undefined : counts?.[id];
          return {
            id,
            label: count === undefined ? label : t('renewals.tabs.counted', { label, count }),
          };
        })}
        value={view}
        onChange={(v) => {
          setNotice('');
          setParams(v === 'due' ? {} : { view: v }, { replace: true });
        }}
      />
      <div
        id="renewals-panel"
        role="tabpanel"
        aria-labelledby={`renewals-tab-${view}`}
        className={styles.panel}
      >
        <p role="status" className={styles.notice} ref={noticeRef} tabIndex={-1}>
          {notice}
        </p>
        {overLimit !== null && (
          <p className={styles.banner}>
            <span className={styles.bannerText}>
              <AlertTriangle size={16} aria-hidden="true" />
              {t('membership.warnings.trainer_over_limit', { name: overLimit })}
            </span>
            <Link className={styles.bannerLink} to="/admin/users?add=trainer">
              {t('trainers.addTrainer')}
            </Link>
          </p>
        )}
        {list.isPending && <Loading />}
        {list.isError && (
          <Card className={`${styles.alert} ${styles.filters}`}>
            <p role="alert">{t('finance.loadError')}</p>
            <Button onClick={() => void list.refetch()}>{t('common.retry')}</Button>
          </Card>
        )}
        {list.isSuccess && rows.length === 0 && (
          <Card>
            <EmptyState icon={UserCheck} title={t(`members.empty.${view}`)} />
          </Card>
        )}
        {list.data && list.data.total > rows.length && (
          <p className={styles.banner}>
            <span className={styles.bannerText}>
              <AlertTriangle size={16} aria-hidden="true" />
              {t('renewals.truncated', { shown: rows.length, total: list.data.total })}
            </span>
            <Link className={styles.bannerLink} to={`/admin/members?view=${view}`}>
              {t('renewals.openMembers')}
            </Link>
          </p>
        )}
        {rows.length > 0 && (
          <ul className={styles.renewalCards}>
            {rows.map((row) => (
              <RenewalCard
                key={row.membership.id}
                row={row}
                onRenew={(el) => {
                  opener.current = el;
                  setNotice('');
                  setRenewing(row);
                }}
              />
            ))}
          </ul>
        )}
      </div>
      {renewing && (
        <RenewSheet
          row={renewing}
          onClose={closeRenew}
          onSaved={saved(renewing.member.firstName)}
        />
      )}
    </Page>
  );
}
