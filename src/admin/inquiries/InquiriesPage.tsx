import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ClipboardList, Plus, Upload } from 'lucide-react';
import {
  INQUIRY_SEARCH,
  INQUIRY_VIEWS,
  type ImportResult,
  type InquiryListItem,
  type InquiryView,
} from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Button, Card, EmptyState, SearchInput, Table, Tabs } from '../../components/ui/ui';
import { formatDate } from '../../lib/dates';
import { formatPhone } from '../../lib/phone';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { DueBadge, InquiryStatusBadge } from './InquiryBadges';
import { formatInstantDay } from './inquiryFormat';
import { ImportLeadsSheet } from './ImportLeadsSheet';
import { InquiryFormSheet } from './InquiryFormSheet';
import { INQUIRIES_KEY, useInquiries } from './inquiriesQueries';
import styles from './Inquiries.module.css';

const DEBOUNCE_MS = 300;

/** Owner and admin: front-desk inquiries by view (Due is the default), searchable by name or mobile. */
export function InquiriesPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const phoneView = useMediaQuery('(max-width: 767px)');
  const [params, setParams] = useSearchParams();
  const view: InquiryView = INQUIRY_VIEWS.find((v) => v === params.get('view')) ?? 'due';
  const urlQ = params.get('q') ?? '';
  // The API refuses searches under 2 characters, so a shorter ?q is not sent.
  const q = urlQ.length >= INQUIRY_SEARCH.min ? urlQ : '';
  const [search, setSearch] = useState(urlQ);
  const [creating, setCreating] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState('');
  const queryClient = useQueryClient();

  // Debounced into ?q (so Back and deep links work); one character waits for the second.
  useEffect(() => {
    const next = search.trim();
    if (next === urlQ || next.length === 1) return;
    const timer = setTimeout(
      () =>
        setParams(
          (p) => {
            const n = new URLSearchParams(p);
            if (next) n.set('q', next);
            else n.delete('q');
            return n;
          },
          { replace: true },
        ),
      DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [search, urlQ, setParams]);

  const selectView = (v: InquiryView) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (v === 'due') n.delete('view');
        else n.set('view', v);
        return n;
      },
      { replace: true },
    );

  const list = useInquiries(view, q);
  const rows = list.data?.pages.flatMap((p) => p.inquiries) ?? [];
  const lang = i18n.language;

  const interest = (i: InquiryListItem) =>
    [
      i.goal && t(`inquiries.goal.${i.goal}`),
      i.preferredTime && t(`inquiries.time.${i.preferredTime}`),
    ]
      .filter(Boolean)
      .join(' · ') || '–';
  const phone = (i: InquiryListItem) =>
    i.phone ? (
      <a className={styles.tel} href={`tel:${i.phone}`}>
        {formatPhone(i.phone)}
      </a>
    ) : (
      '–'
    );
  const followUp = (i: InquiryListItem) =>
    i.followUpOn ? (
      <span className={styles.when}>
        <span>{formatDate(i.followUpOn, lang)}</span>
        <DueBadge due={i.due} />
      </span>
    ) : i.closedAt && (i.status === 'enrolled' || i.status === 'lost') ? (
      <span className={styles.muted}>
        {t(`inquiries.closed.${i.status}`, { date: formatInstantDay(i.closedAt, lang) })}
      </span>
    ) : (
      '–'
    );
  const source = (i: InquiryListItem) => (
    <span className={styles.stack}>
      <span>{t(`inquiries.source.${i.source}`)}</span>
      {i.campaign && <span className={styles.muted}>{i.campaign}</span>}
    </span>
  );
  // Imported leads are due today: show them on the Due list, and say what happened in words.
  const imported = (r: ImportResult) => {
    setImporting(false);
    setNotice(
      r.invalid.length > 0
        ? t('inquiries.import.doneSkipped', { count: r.created, skipped: r.total - r.created })
        : t('inquiries.import.done', { count: r.created }),
    );
    void queryClient.invalidateQueries({ queryKey: INQUIRIES_KEY });
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.delete('view');
        n.delete('q');
        return n;
      },
      { replace: true },
    );
    setSearch('');
  };
  const name = (i: InquiryListItem) => (
    <Link className={styles.name} to={`/admin/inquiries/${i.id}`}>
      {i.name}
    </Link>
  );

  return (
    <Page
      title={t('inquiries.title')}
      actions={
        <>
          <Button icon={Upload} compact onClick={() => setImporting(true)}>
            {t('inquiries.import.action')}
          </Button>
          <Button variant="primary" icon={Plus} compact onClick={() => setCreating(Date.now())}>
            {t('inquiries.new')}
          </Button>
        </>
      }
    >
      {/* Always in the page, so the result of an import is announced when it appears. */}
      <p role="status" className={notice ? styles.notice : styles.noticeEmpty}>
        {notice}
      </p>
      <Tabs<InquiryView>
        label={t('inquiries.tabs.label')}
        idPrefix="inquiries"
        scroll
        items={INQUIRY_VIEWS.map((id) => ({ id, label: t(`inquiries.tabs.${id}`) }))}
        value={view}
        onChange={selectView}
      />
      <Card className={styles.filters}>
        <SearchInput
          label={t('inquiries.search')}
          placeholder={t('inquiries.search')}
          maxLength={INQUIRY_SEARCH.max}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Card>

      <div
        id="inquiries-panel"
        role="tabpanel"
        aria-labelledby={`inquiries-tab-${view}`}
        className={styles.panel}
      >
        {list.isPending && <Loading />}
        {list.isError && (
          <Card className={`${styles.alert} ${styles.filters}`}>
            <p role="alert">{t('inquiries.loadError')}</p>
            <Button onClick={() => void list.refetch()}>{t('common.retry')}</Button>
          </Card>
        )}
        {list.isSuccess && rows.length === 0 && (
          <Card>
            <EmptyState
              icon={ClipboardList}
              title={q ? t('inquiries.none') : t(`inquiries.empty.${view}`)}
            />
          </Card>
        )}
        {rows.length > 0 && !phoneView && (
          <Card>
            <Table label={t('inquiries.title')}>
              <thead>
                <tr>
                  <th scope="col">{t('inquiries.columns.name')}</th>
                  <th scope="col">{t('inquiries.columns.mobile')}</th>
                  <th scope="col">{t('inquiries.columns.source')}</th>
                  <th scope="col">{t('inquiries.columns.interest')}</th>
                  <th scope="col">{t('inquiries.columns.followUp')}</th>
                  <th scope="col">{t('inquiries.columns.status')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id}>
                    <th scope="row">{name(i)}</th>
                    <td className="mono">{phone(i)}</td>
                    <td>{source(i)}</td>
                    <td>{interest(i)}</td>
                    <td>{followUp(i)}</td>
                    <td>
                      <InquiryStatusBadge status={i.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
        {rows.length > 0 && phoneView && (
          <ul className={styles.cards}>
            {rows.map((i) => (
              <Card as="li" key={i.id} className={styles.card}>
                <div className={styles.cardTop}>
                  {name(i)}
                  <InquiryStatusBadge status={i.status} />
                </div>
                <div className={styles.cardLine}>{followUp(i)}</div>
                <div className={styles.cardLine}>
                  {i.phone && <span className="mono">{phone(i)}</span>}
                  {source(i)}
                  <span>{interest(i)}</span>
                </div>
              </Card>
            ))}
          </ul>
        )}
        {list.hasNextPage && (
          <Button onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
            {t('inquiries.more')}
          </Button>
        )}
      </div>

      <ImportLeadsSheet
        open={importing}
        onClose={() => setImporting(false)}
        onImported={imported}
      />
      {creating !== null && (
        <InquiryFormSheet
          key={creating}
          open
          inquiry={null}
          onClose={() => setCreating(null)}
          onSaved={(saved) => {
            setCreating(null);
            void navigate(`/admin/inquiries/${saved.id}`);
          }}
        />
      )}
    </Page>
  );
}
