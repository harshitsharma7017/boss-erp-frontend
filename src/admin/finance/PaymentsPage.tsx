import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Wallet } from 'lucide-react';
import type { PaymentRow } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Button, Card, EmptyState, StatCard, Table } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { addDays, formatDate, todayIst } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { VoidBadge } from '../../components/MembershipBadges';
import { VoidSheet } from './VoidSheet';
import { Field } from './FinanceFields';
import { usePaymentMutations, usePayments } from './financeQueries';
import styles from './Finance.module.css';

const MAX_RANGE_DAYS = 366;

/**
 * Owner: the payment ledger for a date range (default the last 30 days) with a total and Void.
 * Admin: today's collections, for the desk cash-up (the API refuses any other range).
 */
export function PaymentsPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const phoneView = useMediaQuery('(max-width: 767px)');
  const lang = i18n.language;
  const today = todayIst();
  const [from, setFrom] = useState(() => addDays(today, -29));
  const [to, setTo] = useState(today);
  const [voiding, setVoiding] = useState<PaymentRow | null>(null);
  const { void: voidPayment } = usePaymentMutations();
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  const rangeError = !from || !to || to < from || days > MAX_RANGE_DAYS;
  const range = isOwner ? (rangeError ? null : { from, to }) : { from: today, to: today };
  const list = usePayments(range, !!range);
  const rows = list.data?.pages.flatMap((p) => p.payments) ?? [];
  const total = list.data?.pages[0]?.totalPaise ?? 0;

  const member = (p: PaymentRow) => (
    <Link className={styles.link} to={`/admin/members/${p.member.id}`}>
      {p.member.firstName}
    </Link>
  );
  const receipt = (p: PaymentRow) => (
    <Link className={styles.link} to={`/admin/payments/${p.id}/receipt`}>
      {p.receiptNo}
    </Link>
  );
  const amount = (p: PaymentRow) => (
    <span className={styles.badges}>
      {p.voided && <VoidBadge />}
      <span className={styles.num}>{formatInr(p.amountPaise, lang)}</span>
    </span>
  );
  const voidButton = (p: PaymentRow) =>
    isOwner && !p.voided ? (
      <Button
        size="sm"
        variant="danger"
        aria-label={t('payments.voidRow', { receipt: p.receiptNo })}
        onClick={() => setVoiding(p)}
      >
        {t('payments.void')}
      </Button>
    ) : null;

  return (
    <Page title={t(isOwner ? 'payments.title' : 'payments.today')}>
      {isOwner && (
        <Card className={styles.filters}>
          <div className={styles.twoCols}>
            <Field id="pay-from" label={t('payments.from')}>
              <input
                id="pay-from"
                className={styles.input}
                type="date"
                max={to || today}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </Field>
            <Field id="pay-to" label={t('payments.to')}>
              <input
                id="pay-to"
                className={styles.input}
                type="date"
                min={from}
                max={today}
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </Field>
          </div>
          {rangeError && (
            <p role="alert" className={styles.error}>
              {t('finance.errors.range_invalid')}
            </p>
          )}
        </Card>
      )}
      <StatCard
        label={isOwner ? t('payments.total') : t('payments.todayTotal')}
        value={formatInr(total, lang)}
      />

      <div className={styles.panel}>
        {list.isPending && range && <Loading />}
        {list.isError && (
          <Card className={`${styles.alert} ${styles.filters}`}>
            <p role="alert">{t('finance.loadError')}</p>
            <Button onClick={() => void list.refetch()}>{t('common.retry')}</Button>
          </Card>
        )}
        {list.isSuccess && rows.length === 0 && (
          <Card>
            <EmptyState icon={Wallet} title={t(isOwner ? 'payments.none' : 'payments.noneToday')} />
          </Card>
        )}
        {rows.length > 0 && !phoneView && (
          <Card>
            <Table label={t('payments.title')}>
              <thead>
                <tr>
                  <th scope="col">{t('payments.columns.receipt')}</th>
                  <th scope="col">{t('payments.columns.member')}</th>
                  <th scope="col">{t('payments.columns.date')}</th>
                  <th scope="col">{t('payments.columns.method')}</th>
                  <th scope="col">{t('payments.columns.by')}</th>
                  <th scope="col">{t('payments.columns.amount')}</th>
                  {isOwner && (
                    <th scope="col">
                      <span className="sr-only">{t('catalog.columns.actions')}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{receipt(p)}</th>
                    <td>{member(p)}</td>
                    <td>{formatDate(p.receivedOn, lang)}</td>
                    <td>
                      {t(`payments.method.${p.method}`)}
                      {p.reference ? ` · ${p.reference}` : ''}
                    </td>
                    <td>{p.recordedBy.firstName}</td>
                    <td>{amount(p)}</td>
                    {isOwner && <td>{voidButton(p)}</td>}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
        {rows.length > 0 && phoneView && (
          <ul className={styles.cards}>
            {rows.map((p) => (
              <Card as="li" key={p.id} className={styles.card}>
                <div className={styles.cardTop}>
                  {receipt(p)}
                  {amount(p)}
                </div>
                <div className={styles.cardLine}>
                  {member(p)}
                  <span>{formatDate(p.receivedOn, lang)}</span>
                  <span>{t(`payments.method.${p.method}`)}</span>
                </div>
                {voidButton(p)}
              </Card>
            ))}
          </ul>
        )}
        {list.hasNextPage && (
          <Button onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
            {t('members.more')}
          </Button>
        )}
      </div>

      {voiding && (
        <VoidSheet
          title={t('members.detail.voidPayment')}
          intro={t('members.detail.voidPaymentIntro', { receipt: voiding.receiptNo })}
          pending={voidPayment.isPending}
          error={voidPayment.error}
          onClose={() => {
            voidPayment.reset();
            setVoiding(null);
          }}
          onVoid={(reason) =>
            voidPayment.mutate({ id: voiding.id, reason }, { onSuccess: () => setVoiding(null) })
          }
        />
      )}
    </Page>
  );
}
