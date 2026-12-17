import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Ban, RefreshCw, Receipt as ReceiptIcon, Wallet } from 'lucide-react';
import type { AssignmentRow, MemberDetail, MembershipSummary, PaymentRow } from '@contract';
import { Badge, Button, Card } from '../../components/ui/ui';
import { formatDate } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import { MembershipStatus, OwesBadge } from './MemberRowParts';
import { useEndsText } from './useEndsText';
import { VoidBadge } from '../../components/MembershipBadges';
import styles from './Finance.module.css';

/** Membership facts as a definition list: plan, dates, batch, trainer, price, paid and balance. */
function Facts({ m }: { m: MembershipSummary }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const endsText = useEndsText();
  const rows: [string, string][] = [
    [t('membership.fields.plan'), `${m.plan.modeName} · ${m.plan.name}`],
    [
      t('membership.facts.period'),
      `${formatDate(m.startDate, lang)} – ${formatDate(m.endDate, lang)}`,
    ],
    [t('membership.facts.left'), endsText(m.daysLeft)],
    [t('membership.fields.batch'), m.batch?.label ?? t('membership.noBatch')],
    [t('membership.fields.trainer'), m.trainer?.firstName ?? t('membership.noTrainer')],
    [t('membership.fields.offer'), m.offer?.name ?? t('membership.noOffer')],
    [t('membership.fields.price'), formatInr(m.pricePaise, lang)],
    ...(m.priorPaidPaise > 0
      ? ([[t('membership.facts.priorPaid'), formatInr(m.priorPaidPaise, lang)]] as [
          string,
          string,
        ][])
      : []),
    [t('membership.facts.paid'), formatInr(m.paidPaise, lang)],
    [t('membership.facts.balance'), formatInr(m.balancePaise, lang)],
  ];
  return (
    <dl className={styles.facts}>
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The member's current membership, with the actions staff can take on it. */
export function CurrentMembership({
  m,
  isOwner,
  onRenew,
  onPay,
  onEdit,
  onVoid,
}: {
  m: MembershipSummary;
  isOwner: boolean;
  onRenew: () => void;
  onPay: () => void;
  onEdit: () => void;
  onVoid: () => void;
}) {
  const { t } = useTranslation();
  const live = !m.voided && m.state !== 'void';
  return (
    <Card as="section" className={styles.section} aria-labelledby="md-current">
      <div className={styles.cardTop}>
        <h2 id="md-current">{t('members.detail.current')}</h2>
        <span className={styles.badges}>
          <MembershipStatus m={m} />
          <OwesBadge paise={m.balancePaise} />
        </span>
      </div>
      <Facts m={m} />
      {live && (
        <div className={styles.actions}>
          {m.renewedById === null && (
            <Button icon={RefreshCw} onClick={onRenew}>
              {t('members.detail.renew')}
            </Button>
          )}
          {m.balancePaise > 0 && (
            <Button variant="primary" icon={Wallet} onClick={onPay}>
              {t('members.detail.recordPayment')}
            </Button>
          )}
          <Button onClick={onEdit}>{t('members.detail.change')}</Button>
          {isOwner && (
            <Button variant="danger" icon={Ban} onClick={onVoid}>
              {t('members.detail.voidMembership')}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

/** Every membership, newest first, as a chain: a renewal says what it renewed. */
export function MembershipHistory({ memberships }: { memberships: MembershipSummary[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const byId = new Map(memberships.map((m) => [m.id, m]));
  return (
    <Card as="section" className={styles.section} aria-labelledby="md-history">
      <h2 id="md-history">{t('members.detail.history')}</h2>
      <ol className={styles.timeline}>
        {memberships.map((m) => {
          const prev = m.previousMembershipId ? byId.get(m.previousMembershipId) : undefined;
          return (
            <li key={m.id} className={styles.entry}>
              <div className={styles.cardTop}>
                <strong>
                  {m.plan.modeName} · {m.plan.name}
                </strong>
                <span className={styles.badges}>
                  <MembershipStatus m={m} />
                  {m.source === 'migrated' && <Badge>{t('membership.source.migrated')}</Badge>}
                </span>
              </div>
              <p className={styles.muted}>
                {formatDate(m.startDate, lang)} – {formatDate(m.endDate, lang)} ·{' '}
                {formatInr(m.pricePaise, lang)}
                {m.priorPaidPaise + m.paidPaise > 0 &&
                  ` · ${t('membership.facts.paidShort', { amount: formatInr(m.priorPaidPaise + m.paidPaise, lang) })}`}
              </p>
              {prev && (
                <p className={styles.muted}>
                  {t('members.detail.renewedFrom', { date: formatDate(prev.endDate, lang) })}
                </p>
              )}
              {m.voided && m.voidReason && (
                <p className={styles.muted}>
                  {t('members.detail.voidReason', { reason: m.voidReason })}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** Payments with receipt links; voided ones stay listed with VOID and their reason. */
export function PaymentsList({
  payments,
  isOwner,
  onVoid,
}: {
  payments: PaymentRow[];
  isOwner: boolean;
  onVoid: (p: PaymentRow) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  return (
    <Card as="section" className={styles.section} aria-labelledby="md-payments">
      <h2 id="md-payments">{t('members.detail.payments')}</h2>
      {payments.length === 0 && <p className={styles.muted}>{t('members.detail.noPayments')}</p>}
      <ul className={styles.timeline}>
        {payments.map((p) => (
          <li key={p.id} className={styles.entry}>
            <div className={styles.cardTop}>
              <Link className={styles.link} to={`/admin/payments/${p.id}/receipt`}>
                <ReceiptIcon size={14} aria-hidden="true" />
                &nbsp;{p.receiptNo}
              </Link>
              <span className={styles.badges}>
                {p.voided && <VoidBadge />}
                <strong className={styles.num}>{formatInr(p.amountPaise, lang)}</strong>
              </span>
            </div>
            <p className={styles.muted}>
              {formatDate(p.receivedOn, lang)} · {t(`payments.method.${p.method}`)}
              {p.reference ? ` · ${p.reference}` : ''} · {p.recordedBy.firstName}
            </p>
            {p.voided && p.voidReason && (
              <p className={styles.muted}>
                {t('members.detail.voidReason', { reason: p.voidReason })}
              </p>
            )}
            {isOwner && !p.voided && (
              <div className={styles.actions}>
                <Button size="sm" variant="danger" onClick={() => onVoid(p)}>
                  {t('members.detail.voidPayment')}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Who trained this member and when: every assignment change is a row. */
export function TrainerHistory({ assignments }: { assignments: AssignmentRow[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  if (assignments.length === 0) return null;
  return (
    <Card as="section" className={styles.section} aria-labelledby="md-trainers">
      <h2 id="md-trainers">{t('members.detail.trainers')}</h2>
      <ul className={styles.timeline}>
        {assignments.map((a) => (
          <li key={`${a.membershipId}-${a.from}-${a.trainer.id}`} className={styles.entry}>
            <strong>{a.trainer.firstName}</strong>
            <p className={styles.muted}>
              {formatDate(a.from, lang)} –{' '}
              {a.to ? formatDate(a.to, lang) : t('members.detail.untilNow')} ·{' '}
              {t(`trainers.reason.${a.reason}`)}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export type { MemberDetail };
