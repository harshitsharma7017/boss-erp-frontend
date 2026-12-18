import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { EXPENSE_CATEGORIES, REPORT_MAX_MONTHS, type FinanceReport } from '@contract';
import { BarChart, type BarCategory } from '../../components/charts/BarChart';
import { Loading } from '../../components/Loading';
import { Badge, Button, Card, StatCard, Table } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import { addMonths, formatMonth, todayIst } from '../../lib/dates';
import { formatInr, formatInrAxis } from '../../lib/money';
import { Field } from '../finance/FinanceFields';
import fin from '../finance/Finance.module.css';
import { useFinanceReport } from './reportsQueries';
import styles from './Reports.module.css';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const PICKER_MONTHS = 36;
const DEFAULT_MONTHS = 6;
const TABLE_ID = 'finance-months';

/** Whole months from `from` to `to`, both included. */
const span = (from: string, to: string) => {
  const [fy, fm] = from.split('-').map(Number) as [number, number];
  const [ty, tm] = to.split('-').map(Number) as [number, number];
  return (ty - fy) * 12 + (tm - fm) + 1;
};

/** Profit as words as well as a sign: "Loss" in a critical badge, or nothing extra for a profit. */
function LossBadge({ paise }: { paise: number }) {
  const { t } = useTranslation();
  if (paise >= 0) return null;
  return (
    <Badge tone="critical">
      <TrendingDown size={12} aria-hidden="true" />
      {t('analytics.finance.loss')}
    </Badge>
  );
}

/**
 * Income, expenses, profit and the amount still owed, by month (task 16). The range is in the
 * address (`?from=&to=`, default the last 6 months) and never reaches past the current month. Every
 * figure comes from the API; this page only lays them out.
 */
export function FinanceTab() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [params, setParams] = useSearchParams();
  const current = todayIst().slice(0, 7);
  const askedTo = params.get('to') ?? '';
  const to = MONTH.test(askedTo) && askedTo <= current ? askedTo : current;
  const askedFrom = params.get('from') ?? '';
  const from = MONTH.test(askedFrom) ? askedFrom : addMonths(to, 1 - DEFAULT_MONTHS);
  const rangeOk = from <= to && span(from, to) <= REPORT_MAX_MONTHS;
  const report = useFinanceReport(from, to, rangeOk);
  const options = Array.from({ length: PICKER_MONTHS }, (_, i) => addMonths(current, -i));
  // A range from the address may start before the picker's list; keep it selectable.
  const fromOptions = options.includes(from) ? options : [from, ...options];
  const setRange = (next: { from?: string; to?: string }) =>
    setParams(
      (prev) => {
        const q = new URLSearchParams(prev);
        q.set('from', next.from ?? from);
        q.set('to', next.to ?? to);
        return q;
      },
      { replace: true },
    );

  const data = report.data;
  const failedRange = report.error instanceof ApiError && report.error.code === 'range_invalid';

  return (
    <div className={fin.panel}>
      <Card className={fin.filters}>
        <fieldset className={styles.range}>
          <legend className="sr-only">{t('analytics.finance.range')}</legend>
          <div className={fin.twoCols}>
            <Field id="rep-from" label={t('analytics.finance.from')}>
              <select
                id="rep-from"
                className={fin.input}
                value={from}
                onChange={(e) => setRange({ from: e.target.value })}
              >
                {fromOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMonth(m, lang)}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="rep-to" label={t('analytics.finance.to')}>
              <select
                id="rep-to"
                className={fin.input}
                value={to}
                onChange={(e) => setRange({ to: e.target.value })}
              >
                {options.map((m) => (
                  <option key={m} value={m}>
                    {formatMonth(m, lang)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </fieldset>
        {(!rangeOk || failedRange) && (
          <p role="alert" className={fin.error}>
            {t('analytics.finance.rangeInvalid')}
          </p>
        )}
      </Card>

      {rangeOk && report.isPending && <Loading />}
      {rangeOk && report.isError && !failedRange && (
        <Card className={`${fin.alert} ${fin.filters}`}>
          <p role="alert">{t('analytics.finance.loadError')}</p>
          <Button onClick={() => void report.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {rangeOk && data && <Report data={data} lang={lang} />}
    </div>
  );
}

function Report({ data, lang }: { data: FinanceReport; lang: string }) {
  const { t } = useTranslation();
  const money = (p: number) => formatInr(p, lang);
  const first = data.months[0]!;
  const last = data.months[data.months.length - 1]!;
  const soFar = t('analytics.finance.soFar');
  const empty = data.months.every(
    (m) => m.incomePaise === 0 && m.expensesPaise === 0 && m.billedPaise === 0,
  );
  const result = (paise: number) =>
    paise > 0
      ? t('analytics.finance.result.profit', { amount: money(paise) })
      : paise < 0
        ? t('analytics.finance.result.loss', { amount: money(-paise) })
        : t('analytics.finance.result.even');
  const { totals } = data;
  // The axis says "Jul"; the year goes under the first month and every January, "so far" under this month.
  const categories: BarCategory[] = data.months.map((m, i) => ({
    key: m.month,
    label: formatMonth(m.month, lang, 'month'),
    title: `${formatMonth(m.month, lang)}${m.partial ? ` ${soFar}` : ''}`,
    ...(m.partial
      ? { note: soFar }
      : i === 0 || m.month.endsWith('-01')
        ? { note: m.month.slice(0, 4) }
        : {}),
  }));
  const chartProps = {
    categories,
    formatValue: money,
    formatAxis: (p: number, max: number) => formatInrAxis(p, max, lang),
    tableId: TABLE_ID,
  };
  const overspent = data.months.filter((m) => m.expensesPaise > m.incomePaise).length;
  const ProfitStat = (
    <StatCard
      label={t('analytics.finance.profitOrLoss')}
      value={money(totals.profitPaise)}
      badge={
        totals.profitPaise < 0 ? (
          <LossBadge paise={totals.profitPaise} />
        ) : totals.profitPaise > 0 ? (
          <Badge tone="success">
            <TrendingUp size={12} aria-hidden="true" />
            {t('analytics.finance.profit')}
          </Badge>
        ) : (
          <Badge>{t('analytics.finance.even')}</Badge>
        )
      }
    />
  );

  return (
    <>
      <div className={styles.stats}>
        <StatCard label={t('analytics.finance.income')} value={money(totals.incomePaise)} />
        <StatCard label={t('analytics.finance.expenses')} value={money(totals.expensesPaise)} />
        {ProfitStat}
        <StatCard
          label={
            last.partial
              ? t('analytics.finance.owedNow', { month: formatMonth(last.month, lang) })
              : t('analytics.finance.owedAt', { month: formatMonth(last.month, lang) })
          }
          value={money(totals.closingDuesPaise)}
        />
      </div>

      {empty ? (
        <Card className={fin.section}>
          <p>{t('analytics.finance.noData')}</p>
        </Card>
      ) : (
        <>
          <Card as="section" className={fin.section} aria-labelledby="chart-in-ex">
            <h2 id="chart-in-ex">{t('analytics.finance.incomeVsExpenses')}</h2>
            <BarChart
              {...chartProps}
              label={t('analytics.finance.summaryIncome', {
                from: formatMonth(first.month, lang),
                to: formatMonth(last.month, lang),
                income: money(totals.incomePaise),
                expenses: money(totals.expensesPaise),
                n: overspent,
                total: data.months.length,
              })}
              series={[
                {
                  id: 'income',
                  name: t('analytics.finance.income'),
                  values: data.months.map((m) => m.incomePaise),
                  tone: 'income',
                },
                {
                  id: 'expenses',
                  name: t('analytics.finance.expenses'),
                  values: data.months.map((m) => m.expensesPaise),
                  tone: 'expense',
                  hatch: true,
                },
              ]}
            />
          </Card>
          <Card as="section" className={fin.section} aria-labelledby="chart-profit">
            <h2 id="chart-profit">{t('analytics.finance.profitByMonth')}</h2>
            <BarChart
              {...chartProps}
              labelLast
              lossName={t('analytics.finance.loss')}
              label={t('analytics.finance.summaryProfit', {
                from: formatMonth(first.month, lang),
                to: formatMonth(last.month, lang),
                overall: result(totals.profitPaise),
                month: formatMonth(last.month, lang),
                soFar: last.partial ? ` ${soFar}` : '',
                latest: result(last.profitPaise),
              })}
              series={[
                {
                  id: 'profit',
                  name: t('analytics.finance.profit'),
                  values: data.months.map((m) => m.profitPaise),
                  tone: 'income',
                  lossBelowZero: true,
                },
              ]}
            />
          </Card>
        </>
      )}

      <Card
        as="section"
        className={`${fin.section} ${styles.tableCard}`}
        aria-labelledby="months-h"
      >
        <h2 id="months-h">{t('analytics.finance.monthByMonth')}</h2>
        <Table id={TABLE_ID} label={t('analytics.finance.tableCaption')}>
          <thead>
            <tr>
              <th scope="col">{t('analytics.finance.month')}</th>
              <th scope="col">{t('analytics.finance.profitOrLoss')}</th>
              <th scope="col">{t('analytics.finance.dues')}</th>
              <th scope="col">{t('analytics.finance.income')}</th>
              <th scope="col">{t('analytics.finance.expenses')}</th>
              <th scope="col">{t('analytics.finance.billed')}</th>
            </tr>
          </thead>
          <tbody>
            {data.months.map((m) => (
              <tr key={m.month}>
                <th scope="row">
                  <span className={fin.badges}>
                    {formatMonth(m.month, lang)}
                    {m.partial && <Badge>{soFar}</Badge>}
                  </span>
                </th>
                <td>
                  <span className={fin.badges}>
                    <span className={fin.num}>{money(m.profitPaise)}</span>
                    <LossBadge paise={m.profitPaise} />
                  </span>
                </td>
                <td className={fin.num}>{money(m.duesOutstandingPaise)}</td>
                <td className={fin.num}>{money(m.incomePaise)}</td>
                <td className={fin.num}>{money(m.expensesPaise)}</td>
                <td className={fin.num}>{money(m.billedPaise)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={styles.totalRow}>
              <th scope="row">{t('analytics.finance.total')}</th>
              <td>
                <span className={fin.badges}>
                  <span className={fin.num}>{money(totals.profitPaise)}</span>
                  <LossBadge paise={totals.profitPaise} />
                </span>
              </td>
              <td className={fin.num}>
                {t('analytics.finance.closing', { amount: money(totals.closingDuesPaise) })}
              </td>
              <td className={fin.num}>{money(totals.incomePaise)}</td>
              <td className={fin.num}>{money(totals.expensesPaise)}</td>
              <td className={fin.num}>{money(totals.billedPaise)}</td>
            </tr>
          </tfoot>
        </Table>
        <p className={fin.hint}>{t('analytics.finance.duesNote')}</p>
      </Card>

      <Card as="section" className={fin.section} aria-labelledby="cats-h">
        <h2 id="cats-h">{t('analytics.finance.byCategory')}</h2>
        <Table label={t('analytics.finance.categoryCaption')}>
          <thead>
            <tr>
              <th scope="col">{t('analytics.finance.category')}</th>
              <th scope="col">{t('analytics.finance.total')}</th>
              {data.months.map((m) => (
                <th key={m.month} scope="col">
                  {formatMonth(m.month, lang, 'short')}
                  {m.partial ? ` ${soFar}` : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {EXPENSE_CATEGORIES.map((c) => {
              const row = data.byCategory.find((r) => r.category === c);
              return (
                <tr key={c}>
                  <th scope="row">{t(`expenses.categories.${c}`)}</th>
                  <td className={fin.num}>{money(row?.totalPaise ?? 0)}</td>
                  {data.months.map((m, i) => (
                    <td key={m.month} className={fin.num}>
                      {row?.months[i] ? money(row.months[i]!) : '—'}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
