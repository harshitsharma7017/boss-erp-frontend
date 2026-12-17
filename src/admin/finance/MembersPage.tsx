import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Users as UsersIcon, UserPlus, X } from 'lucide-react';
import { MEMBER_SEARCH, MEMBER_VIEWS, type MemberRow, type MemberView } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import {
  Button,
  Card,
  EmptyState,
  LinkButton,
  SearchInput,
  Table,
  Tabs,
} from '../../components/ui/ui';
import { formatDate } from '../../lib/dates';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { MembershipStatus, OwesBadge } from './MemberRowParts';
import { useEndsText } from './useEndsText';
import { useMembers, useTrainerOptions } from './financeQueries';
import styles from './Finance.module.css';

const DEBOUNCE_MS = 300;

/** Owner and admin: every member with the current membership, by view, searchable by name or mobile. */
export function MembersPage() {
  const { t, i18n } = useTranslation();
  const phoneView = useMediaQuery('(max-width: 767px)');
  const [params, setParams] = useSearchParams();
  const view: MemberView = MEMBER_VIEWS.find((v) => v === params.get('view')) ?? 'all';
  const urlQ = params.get('q') ?? '';
  // The API refuses searches under 2 characters, so a shorter ?q is not sent.
  const q = urlQ.length >= MEMBER_SEARCH.min ? urlQ : '';
  const trainerId = params.get('trainer') ?? '';
  const [search, setSearch] = useState(urlQ);
  const trainers = useTrainerOptions();
  const trainerName = trainers.data?.find((u) => u.id === trainerId)?.firstName;
  const endsText = useEndsText();
  const lang = i18n.language;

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

  const setParam = (key: string, value: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (value) n.set(key, value);
        else n.delete(key);
        return n;
      },
      { replace: true },
    );

  const list = useMembers(view, q, trainerId);
  const rows = list.data?.pages.flatMap((p) => p.members) ?? [];

  const name = (r: MemberRow) => (
    <Link className={styles.link} to={`/admin/members/${r.member.id}`}>
      {r.member.firstName}
    </Link>
  );
  const planText = (r: MemberRow) =>
    r.current ? `${r.current.plan.modeName} · ${r.current.plan.name}` : t('members.noMembership');
  const ends = (r: MemberRow) =>
    r.current ? (
      <span className={styles.stack}>
        <span>{formatDate(r.current.endDate, lang)}</span>
        <span className={styles.muted}>{endsText(r.current.daysLeft)}</span>
      </span>
    ) : (
      '–'
    );
  const status = (r: MemberRow) =>
    r.current ? (
      <span className={styles.badges}>
        <MembershipStatus m={r.current} />
      </span>
    ) : null;
  const trainer = (r: MemberRow) => r.current?.trainer?.firstName ?? '–';

  return (
    <Page
      title={t('members.title')}
      actions={
        <LinkButton to="/admin/users?add=member" variant="primary" icon={UserPlus} compact>
          {t('members.add')}
        </LinkButton>
      }
    >
      <Tabs<MemberView>
        label={t('members.tabs.label')}
        idPrefix="members"
        scroll
        items={MEMBER_VIEWS.map((id) => ({ id, label: t(`members.tabs.${id}`) }))}
        value={view}
        onChange={(v) => setParam('view', v === 'all' ? null : v)}
      />
      <Card className={styles.filters}>
        <SearchInput
          label={t('members.search')}
          placeholder={t('members.search')}
          maxLength={MEMBER_SEARCH.max}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {trainerId && (
          <p className={styles.badges}>
            <span>
              {t('members.trainerFilter', { name: trainerName ?? t('membership.fields.trainer') })}
            </span>
            <Button size="sm" icon={X} onClick={() => setParam('trainer', null)}>
              {t('members.clearTrainer')}
            </Button>
          </p>
        )}
      </Card>

      <div
        id="members-panel"
        role="tabpanel"
        aria-labelledby={`members-tab-${view}`}
        className={styles.panel}
      >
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
              icon={UsersIcon}
              title={q || trainerId ? t('members.none') : t(`members.empty.${view}`)}
            />
          </Card>
        )}
        {rows.length > 0 && !phoneView && (
          <Card>
            <Table label={t('members.title')}>
              <thead>
                <tr>
                  <th scope="col">{t('members.columns.name')}</th>
                  <th scope="col">{t('members.columns.plan')}</th>
                  <th scope="col">{t('members.columns.ends')}</th>
                  <th scope="col">{t('members.columns.status')}</th>
                  <th scope="col">{t('members.columns.trainer')}</th>
                  <th scope="col">{t('members.columns.balance')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.member.id}>
                    <th scope="row">{name(r)}</th>
                    <td>{planText(r)}</td>
                    <td>{ends(r)}</td>
                    <td>{status(r)}</td>
                    <td>{trainer(r)}</td>
                    <td>
                      <OwesBadge paise={r.balancePaise} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
        {rows.length > 0 && phoneView && (
          <ul className={styles.cards}>
            {rows.map((r) => (
              <Card as="li" key={r.member.id} className={styles.card}>
                <div className={styles.cardTop}>
                  {name(r)}
                  <span className={styles.badges}>{status(r)}</span>
                </div>
                <div className={styles.cardLine}>
                  <span>{planText(r)}</span>
                </div>
                {r.current && (
                  <div className={styles.cardLine}>
                    <span>
                      {t('members.endsOn', { date: formatDate(r.current.endDate, lang) })}
                    </span>
                    <span>{endsText(r.current.daysLeft)}</span>
                    <span>{trainer(r)}</span>
                  </div>
                )}
                <OwesBadge paise={r.balancePaise} />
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
    </Page>
  );
}
