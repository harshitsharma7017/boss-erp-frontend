import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Plus, Receipt } from 'lucide-react';
import { EXPENSE_CATEGORIES, type ExpenseCategory, type ExpenseRow } from '@contract';
import { Loading } from '../../components/Loading';
import { VoidBadge } from '../../components/MembershipBadges';
import { Page } from '../../components/ui/Page';
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  SelectField,
  StatCard,
  Table,
} from '../../components/ui/ui';
import { addMonths, formatDate, formatMonth, todayIst } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { AddExpenseSheet } from './AddExpenseSheet';
import { useExpenseMutations, useExpenses } from './expensesQueries';
import { VoidSheet } from './VoidSheet';
import styles from './Finance.module.css';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Owner only: a month of expenses by category, with the month's total, an Add sheet and Void with a
 * reason. Voided rows stay in the list, marked Void, and are not in the total (the API does that).
 */
export function ExpensesPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const phoneView = useMediaQuery('(max-width: 767px)');
  const [params, setParams] = useSearchParams();
  const current = todayIst().slice(0, 7);
  const asked = params.get('month') ?? '';
  const month = MONTH.test(asked) && asked <= current ? asked : current;
  const askedCategory = params.get('category');
  const category = (EXPENSE_CATEGORIES as readonly string[]).includes(askedCategory ?? '')
    ? (askedCategory as ExpenseCategory)
    : '';
  const list = useExpenses(month, category);
  const { void: voidExpense } = useExpenseMutations();
  const [adding, setAdding] = useState(false);
  const [voiding, setVoiding] = useState<ExpenseRow | null>(null);
  const [saved, setSaved] = useState(false);
  const rows = list.data?.pages.flatMap((p) => p.expenses) ?? [];
  const total = list.data?.pages[0]?.totalPaise ?? 0;
  const campaigns = [...new Set(rows.flatMap((r) => (r.campaign ? [r.campaign] : [])))];
  const monthName = formatMonth(month, lang);

  const go = (next: { month?: string; category?: string }) => {
    setSaved(false);
    setParams(
      (prev) => {
        const q = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(next)) {
          if (v) q.set(k, v);
          else q.delete(k);
        }
        return q;
      },
      { replace: true },
    );
  };

  const details = (e: ExpenseRow) => (
    <span className={styles.details}>
      {e.channel && (
        <span>
          {t(`expenses.channels.${e.channel}`)}
          {e.campaign ? ` · ${e.campaign}` : ''}
        </span>
      )}
      {e.note && <span className={styles.muted}>{e.note}</span>}
      {e.voided && e.voidReason && (
        <span className={styles.muted}>{t('expenses.voidReason', { reason: e.voidReason })}</span>
      )}
    </span>
  );
  const amount = (e: ExpenseRow) => (
    <span className={styles.badges}>
      {e.voided && <VoidBadge />}
      <span className={styles.num}>{formatInr(e.amountPaise, lang)}</span>
    </span>
  );
  const voidButton = (e: ExpenseRow) =>
    e.voided ? null : (
      <Button
        size="sm"
        variant="danger"
        aria-label={t('expenses.voidRow', {
          category: t(`expenses.categories.${e.category}`),
          amount: formatInr(e.amountPaise, lang),
          date: formatDate(e.date, lang),
        })}
        onClick={() => setVoiding(e)}
      >
        {t('expenses.void')}
      </Button>
    );

  return (
    <Page
      title={t('expenses.title')}
      actions={
        <Button variant="primary" icon={Plus} compact onClick={() => setAdding(true)}>
          {t('expenses.add')}
        </Button>
      }
    >
      <Card className={`${styles.filters} ${styles.panel}`}>
        <div className={styles.monthBar}>
          <IconButton
            icon={ChevronLeft}
            label={t('expenses.prevMonth')}
            onClick={() => go({ month: addMonths(month, -1) })}
          />
          <span className={styles.monthName} aria-live="polite">
            <time dateTime={month}>{monthName}</time>
          </span>
          <IconButton
            icon={ChevronRight}
            label={t('expenses.nextMonth')}
            disabled={month >= current}
            onClick={() => go({ month: addMonths(month, 1) })}
          />
        </div>
        <SelectField
          label={t('expenses.category')}
          value={category}
          onChange={(e) => go({ category: e.target.value })}
        >
          <option value="">{t('expenses.allCategories')}</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(`expenses.categories.${c}`)}
            </option>
          ))}
        </SelectField>
      </Card>
      <StatCard
        label={
          category
            ? t('expenses.totalIn', {
                month: monthName,
                category: t(`expenses.categories.${category}`),
              })
            : t('expenses.total', { month: monthName })
        }
        value={formatInr(total, lang)}
      />
      {saved && (
        <p role="status" className={styles.notice}>
          {t('expenses.saved')}
        </p>
      )}

      <div className={styles.panel}>
        {list.isPending && <Loading />}
        {list.isError && (
          <Card className={`${styles.alert} ${styles.filters}`}>
            <p role="alert">{t('finance.loadError')}</p>
            <Button onClick={() => void list.refetch()}>{t('common.retry')}</Button>
          </Card>
        )}
        {list.isSuccess && rows.length === 0 && (
          <Card>
            <EmptyState
              icon={Receipt}
              title={t(category ? 'expenses.noneCategory' : 'expenses.none')}
            />
          </Card>
        )}
        {rows.length > 0 && !phoneView && (
          <Card>
            <Table label={t('expenses.title')}>
              <thead>
                <tr>
                  <th scope="col">{t('expenses.columns.date')}</th>
                  <th scope="col">{t('expenses.columns.category')}</th>
                  <th scope="col">{t('expenses.columns.details')}</th>
                  <th scope="col">{t('expenses.columns.by')}</th>
                  <th scope="col">{t('expenses.columns.amount')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('catalog.columns.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <th scope="row">{formatDate(e.date, lang)}</th>
                    <td>{t(`expenses.categories.${e.category}`)}</td>
                    <td>{details(e)}</td>
                    <td>{e.recordedBy.firstName}</td>
                    <td>{amount(e)}</td>
                    <td>{voidButton(e)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
        {rows.length > 0 && phoneView && (
          <ul className={styles.cards}>
            {rows.map((e) => (
              <Card as="li" key={e.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <strong>{t(`expenses.categories.${e.category}`)}</strong>
                  {amount(e)}
                </div>
                <div className={styles.cardLine}>
                  <span>{formatDate(e.date, lang)}</span>
                  <span>{e.recordedBy.firstName}</span>
                </div>
                {details(e)}
                {voidButton(e)}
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

      {adding && (
        <AddExpenseSheet
          campaigns={campaigns}
          defaultCategory={category}
          onClose={() => setAdding(false)}
          onSaved={(expense) => {
            setAdding(false);
            // Show the month the expense landed in, so it is on screen.
            go({
              month: expense.date.slice(0, 7),
              ...(category && category !== expense.category ? { category: '' } : {}),
            });
            setSaved(true);
          }}
        />
      )}
      {voiding && (
        <VoidSheet
          title={t('expenses.voidTitle')}
          intro={t('expenses.voidIntro', {
            category: t(`expenses.categories.${voiding.category}`),
            amount: formatInr(voiding.amountPaise, lang),
            date: formatDate(voiding.date, lang),
          })}
          pending={voidExpense.isPending}
          error={voidExpense.error}
          onClose={() => {
            voidExpense.reset();
            setVoiding(null);
          }}
          onVoid={(reason) =>
            voidExpense.mutate({ id: voiding.id, reason }, { onSuccess: () => setVoiding(null) })
          }
        />
      )}
    </Page>
  );
}
