import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { INQUIRY_SOURCES, type CplReason, type LeadsReport } from '@contract';
import { BarChart } from '../../components/charts/BarChart';
import { Badge, Card, StatCard, Table } from '../../components/ui/ui';
import { formatMonth } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import fin from '../finance/Finance.module.css';
import { monthCategories } from './monthCategories';
import { ReportFrame } from './ReportFrame';
import { useReportRange } from './reportRange';
import { useLeadsReport } from './reportsQueries';
import styles from './Reports.module.css';

const TABLE_ID = 'leads-meta-months';

/**
 * Leads by source, Meta ads leads, spend and cost per lead by month and by campaign (task 15). The
 * report says where its numbers come from, so this page never calls them synced.
 */
export function LeadsTab() {
  const { t, i18n } = useTranslation();
  const { from, to, rangeOk } = useReportRange();
  const query = useLeadsReport(from, to, rangeOk);
  return (
    <ReportFrame query={query} loadError={t('analytics.leads.loadError')}>
      {(data) => <Leads data={data} lang={i18n.language} />}
    </ReportFrame>
  );
}

/** A cost per lead, or a dash with the reason in words ("No leads yet", "No spend entered"). */
function Cpl({
  paise,
  reason,
  lang,
}: {
  paise: number | null;
  reason: CplReason | null;
  lang: string;
}) {
  const { t } = useTranslation();
  if (paise !== null) return <span className={fin.num}>{formatInr(paise, lang)}</span>;
  return (
    <span className={styles.none}>— {reason ? t(`analytics.leads.cplReason.${reason}`) : ''}</span>
  );
}

function Leads({ data, lang }: { data: LeadsReport; lang: string }) {
  const { t } = useTranslation();
  const k = (key: string, o: Record<string, unknown> = {}) => t(`analytics.leads.${key}`, o);
  const money = (p: number) => formatInr(p, lang);
  const soFar = t('analytics.finance.soFar');
  const first = data.months[0]!;
  const last = data.months[data.months.length - 1]!;
  const { totals } = data;
  const allLeads = data.months.reduce((a, m) => a + m.totalLeads, 0);
  const empty = allLeads === 0 && totals.metaSpendPaise === 0;

  return (
    <>
      {/* The data is staff entry and a CSV upload, never a live feed: say so before any figure. */}
      <Card as="section" className={fin.section} aria-labelledby="leads-source-h">
        <h2 id="leads-source-h" className="sr-only">
          {k('tab')}
        </h2>
        <p className={styles.sourceNote}>
          <Badge>{k('notSynced')}</Badge> {k('sourceNote')}
        </p>
        <p className={styles.links}>
          <Link to="/admin/inquiries">{k('openInquiries')}</Link>
          <Link to="/admin/expenses?category=marketing">{k('openExpenses')}</Link>
        </p>
      </Card>

      <div className={styles.stats}>
        <StatCard
          label={k('cpl')}
          value={totals.cplPaise === null ? '—' : money(totals.cplPaise)}
          badge={totals.cplReason ? <Badge>{k(`cplReason.${totals.cplReason}`)}</Badge> : undefined}
        />
        <StatCard label={k('metaLeads')} value={totals.metaLeads} />
        <StatCard label={k('spend')} value={money(totals.metaSpendPaise)} />
        <StatCard label={k('metaEnrolled')} value={totals.metaEnrolled} />
      </div>

      {empty ? (
        <Card className={fin.section}>
          <p>{k('noData')}</p>
        </Card>
      ) : (
        <Card as="section" className={fin.section} aria-labelledby="chart-leads">
          <h2 id="chart-leads">{k('byMonth')}</h2>
          <BarChart
            categories={monthCategories(data.months, lang, soFar)}
            formatValue={(n) => String(n)}
            formatAxis={(n) => String(n)}
            minStep={1}
            tableId="leads-source-months"
            label={k('summary', {
              from: formatMonth(first.month, lang),
              to: formatMonth(last.month, lang),
              total: allLeads,
              meta: totals.metaLeads,
            })}
            series={[
              {
                id: 'all',
                name: k('allLeads'),
                values: data.months.map((m) => m.totalLeads),
                tone: 'income',
              },
              {
                id: 'meta',
                name: t('inquiries.source.meta_ads'),
                values: data.months.map((m) => m.metaLeads),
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
        aria-labelledby="leads-meta-h"
      >
        <h2 id="leads-meta-h">{k('metaByMonth')}</h2>
        <Table id={TABLE_ID} label={k('metaCaption')}>
          <thead>
            <tr>
              <th scope="col">{k('month')}</th>
              <th scope="col">{k('cpl')}</th>
              <th scope="col">{k('metaLeads')}</th>
              <th scope="col">{k('enrolled')}</th>
              <th scope="col">{k('spend')}</th>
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
                  <Cpl paise={m.cplPaise} reason={m.cplReason} lang={lang} />
                </td>
                <td className={fin.num}>{m.metaLeads}</td>
                <td className={fin.num}>{m.metaEnrolled}</td>
                <td className={fin.num}>{money(m.metaSpendPaise)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={styles.totalRow}>
              <th scope="row">{k('total')}</th>
              <td>
                <Cpl paise={totals.cplPaise} reason={totals.cplReason} lang={lang} />
              </td>
              <td className={fin.num}>{totals.metaLeads}</td>
              <td className={fin.num}>{totals.metaEnrolled}</td>
              <td className={fin.num}>{money(totals.metaSpendPaise)}</td>
            </tr>
          </tfoot>
        </Table>
      </Card>

      <Card
        as="section"
        className={`${fin.section} ${styles.tableCard}`}
        aria-labelledby="leads-campaigns-h"
      >
        <h2 id="leads-campaigns-h">{k('campaigns')}</h2>
        {data.campaigns.length === 0 ? (
          <p>{k('noCampaigns')}</p>
        ) : (
          <Table label={k('campaignsCaption')}>
            <thead>
              <tr>
                <th scope="col">{k('campaign')}</th>
                <th scope="col">{k('cpl')}</th>
                <th scope="col">{k('metaLeads')}</th>
                <th scope="col">{k('enrolled')}</th>
                <th scope="col">{k('spend')}</th>
              </tr>
            </thead>
            <tbody>
              {data.campaigns.map((c) => (
                <tr key={c.campaign}>
                  <th scope="row">{c.campaign}</th>
                  <td>
                    <Cpl paise={c.cplPaise} reason={c.cplReason} lang={lang} />
                  </td>
                  <td className={fin.num}>{c.leads}</td>
                  <td className={fin.num}>{c.enrolled}</td>
                  <td className={fin.num}>{money(c.spendPaise)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <h3 className={styles.subHead}>{k('unassigned')}</h3>
        <p>
          {k('unassignedText', {
            spend: money(data.unassignedSpendPaise),
            leads: data.unassignedLeads,
          })}
        </p>
        <p className={fin.hint}>{k('unassignedHint')}</p>
      </Card>

      <Card
        as="section"
        className={`${fin.section} ${styles.tableCard}`}
        aria-labelledby="leads-source-table-h"
      >
        <h2 id="leads-source-table-h">{k('bySource')}</h2>
        <Table id="leads-source-months" label={k('bySourceCaption')}>
          <thead>
            <tr>
              <th scope="col">{k('month')}</th>
              <th scope="col">{k('allLeads')}</th>
              {INQUIRY_SOURCES.map((s) => (
                <th key={s} scope="col">
                  {t(`inquiries.source.${s}`)}
                </th>
              ))}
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
                <td className={fin.num}>{m.totalLeads}</td>
                {INQUIRY_SOURCES.map((s) => (
                  <td key={s} className={fin.num}>
                    {m.bySource[s]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className={styles.totalRow}>
              <th scope="row">{k('total')}</th>
              <td className={fin.num}>{allLeads}</td>
              {INQUIRY_SOURCES.map((s) => (
                <td key={s} className={fin.num}>
                  {data.months.reduce((a, m) => a + m.bySource[s], 0)}
                </td>
              ))}
            </tr>
          </tfoot>
        </Table>
      </Card>
    </>
  );
}
