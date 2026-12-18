import { useTranslation } from 'react-i18next';
import type { SalesReport } from '@contract';
import { BarChart } from '../../components/charts/BarChart';
import { Badge, Card, StatCard, Table } from '../../components/ui/ui';
import { formatMonth } from '../../lib/dates';
import { formatInr, formatPercent } from '../../lib/money';
import fin from '../finance/Finance.module.css';
import { monthCategories } from './monthCategories';
import { ReportFrame } from './ReportFrame';
import { useReportRange } from './reportRange';
import { useSalesReport } from './reportsQueries';
import styles from './Reports.module.css';

const TABLE_ID = 'sales-months';

/**
 * Sales by month, the result of each offer, and how many 3-month members moved to 1 year (task 7).
 * Every figure, and the conversion rule itself, comes from the API; this only lays them out.
 */
export function SalesTab() {
  const { t, i18n } = useTranslation();
  const { from, to, rangeOk } = useReportRange();
  const query = useSalesReport(from, to, rangeOk);
  return (
    <ReportFrame query={query} loadError={t('analytics.sales.loadError')}>
      {(data) => <Sales data={data} lang={i18n.language} />}
    </ReportFrame>
  );
}

function Sales({ data, lang }: { data: SalesReport; lang: string }) {
  const { t } = useTranslation();
  const k = (key: string, o: Record<string, unknown> = {}) => t(`analytics.sales.${key}`, o);
  const money = (p: number) => formatInr(p, lang);
  const soFar = t('analytics.finance.soFar');
  const first = data.months[0]!;
  const last = data.months[data.months.length - 1]!;
  const { totals } = data;
  const sold = totals.newCount + totals.renewalCount;
  const conv = totals.conversion;
  const nothingSold = sold === 0;
  const offerRows = data.offers.filter((o) => o.count > 0);
  const rate = (r: number | null) => (r === null ? '—' : formatPercent(r, lang));

  return (
    <>
      <div className={styles.stats}>
        <StatCard
          label={k('conversion')}
          value={rate(conv.rate)}
          badge={
            <Badge>
              {conv.ended === 0
                ? k('noneEnded')
                : k('conversionOf', { toYear: conv.toYear, ended: conv.ended })}
            </Badge>
          }
        />
        <StatCard label={k('sold')} value={sold} />
        <StatCard label={k('billed')} value={money(totals.billedPaise)} />
        <StatCard label={k('discounts')} value={money(totals.discountPaise)} />
      </div>

      {nothingSold ? (
        <Card className={fin.section}>
          <p>{k('noSales')}</p>
        </Card>
      ) : (
        <Card as="section" className={fin.section} aria-labelledby="chart-sales">
          <h2 id="chart-sales">{k('byMonth')}</h2>
          <BarChart
            categories={monthCategories(data.months, lang, soFar)}
            formatValue={(n) => String(n)}
            formatAxis={(n) => String(n)}
            minStep={1}
            tableId={TABLE_ID}
            label={k('summary', {
              from: formatMonth(first.month, lang),
              to: formatMonth(last.month, lang),
              new: totals.newCount,
              renewals: totals.renewalCount,
              billed: money(totals.billedPaise),
            })}
            series={[
              {
                id: 'new',
                name: k('new'),
                values: data.months.map((m) => m.newCount),
                tone: 'income',
              },
              {
                id: 'renewals',
                name: k('renewals'),
                values: data.months.map((m) => m.renewalCount),
                tone: 'expense',
                hatch: true,
              },
            ]}
          />
        </Card>
      )}

      <Card
        as="section"
        className={`${fin.section} ${styles.tableCard}`}
        aria-labelledby="sales-months-h"
      >
        <h2 id="sales-months-h">{k('monthTable')}</h2>
        <Table id={TABLE_ID} label={k('monthCaption')}>
          <thead>
            <tr>
              <th scope="col">{k('month')}</th>
              <th scope="col">{k('billed')}</th>
              <th scope="col">{k('new')}</th>
              <th scope="col">{k('renewals')}</th>
              <th scope="col">{k('discounts')}</th>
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
                <td className={fin.num}>{money(m.billedPaise)}</td>
                <td className={fin.num}>{m.newCount}</td>
                <td className={fin.num}>{m.renewalCount}</td>
                <td className={fin.num}>{money(m.discountPaise)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={styles.totalRow}>
              <th scope="row">{k('total')}</th>
              <td className={fin.num}>{money(totals.billedPaise)}</td>
              <td className={fin.num}>{totals.newCount}</td>
              <td className={fin.num}>{totals.renewalCount}</td>
              <td className={fin.num}>{money(totals.discountPaise)}</td>
            </tr>
          </tfoot>
        </Table>
      </Card>

      <Card
        as="section"
        className={`${fin.section} ${styles.tableCard}`}
        aria-labelledby="sales-offers-h"
      >
        <h2 id="sales-offers-h">{k('offers')}</h2>
        {offerRows.length === 0 ? (
          <p>{k('noSales')}</p>
        ) : (
          <Table label={k('offersCaption')}>
            <thead>
              <tr>
                <th scope="col">{k('offer')}</th>
                <th scope="col">{k('count')}</th>
                <th scope="col">{k('net')}</th>
                <th scope="col">{k('collected')}</th>
                <th scope="col">{k('discount')}</th>
                <th scope="col">{k('gross')}</th>
              </tr>
            </thead>
            <tbody>
              {offerRows.map((o) => (
                <tr key={o.offerId ?? 'none'}>
                  <th scope="row">{o.offerId === null ? k('noOffer') : o.name}</th>
                  <td className={fin.num}>{o.count}</td>
                  <td className={fin.num}>{money(o.netPaise)}</td>
                  <td className={fin.num}>{money(o.collectedPaise)}</td>
                  <td className={fin.num}>{money(o.discountPaise)}</td>
                  <td className={fin.num}>{money(o.grossPaise)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className={fin.hint}>{k('offersNote')}</p>
      </Card>

      <Card
        as="section"
        className={`${fin.section} ${styles.tableCard}`}
        aria-labelledby="sales-conv-h"
      >
        <h2 id="sales-conv-h">{k('conversionTitle')}</h2>
        <p className={fin.hint}>{k('conversionRule')}</p>
        <Table label={k('conversionCaption')}>
          <thead>
            <tr>
              <th scope="col">{k('month')}</th>
              <th scope="col">{k('rate')}</th>
              <th scope="col">{k('ended')}</th>
              <th scope="col">{k('toYear')}</th>
              <th scope="col">{k('toOther')}</th>
              <th scope="col">{k('notRenewed')}</th>
              <th scope="col">{k('pending')}</th>
            </tr>
          </thead>
          <tbody>
            {data.conversion.map((c) => (
              <tr key={c.month}>
                <th scope="row">
                  <span className={fin.badges}>
                    {formatMonth(c.month, lang)}
                    {c.partial && <Badge>{soFar}</Badge>}
                  </span>
                </th>
                <td>
                  {c.rate === null ? (
                    <span className={styles.none}>— {k('noneEnded')}</span>
                  ) : (
                    <span className={styles.rate}>
                      <strong className={fin.num}>{rate(c.rate)}</strong>
                      <span className={styles.sub}>
                        {k('conversionOf', { toYear: c.toYear, ended: c.ended })}
                      </span>
                    </span>
                  )}
                </td>
                <td className={fin.num}>{c.ended}</td>
                <td className={fin.num}>{c.toYear}</td>
                <td className={fin.num}>{c.toOther}</td>
                <td className={fin.num}>{c.notRenewed}</td>
                <td className={fin.num}>{c.pending}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={styles.totalRow}>
              <th scope="row">{k('total')}</th>
              <td>
                {conv.rate === null ? (
                  <span className={styles.none}>— {k('noneEnded')}</span>
                ) : (
                  <span className={styles.rate}>
                    <strong className={fin.num}>{rate(conv.rate)}</strong>
                    <span className={styles.sub}>
                      {k('conversionOf', { toYear: conv.toYear, ended: conv.ended })}
                    </span>
                  </span>
                )}
              </td>
              <td className={fin.num}>{conv.ended}</td>
              <td className={fin.num}>{conv.toYear}</td>
              <td className={fin.num}>{data.conversion.reduce((a, c) => a + c.toOther, 0)}</td>
              <td className={fin.num}>{data.conversion.reduce((a, c) => a + c.notRenewed, 0)}</td>
              <td className={fin.num}>{data.conversion.reduce((a, c) => a + c.pending, 0)}</td>
            </tr>
          </tfoot>
        </Table>
      </Card>
    </>
  );
}
