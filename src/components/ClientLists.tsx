import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import type { ClientRow, TrainerClients } from '@contract';
import { formatDate } from '../lib/dates';
import { useMediaQuery } from '../lib/useMediaQuery';
import { RenewalBadge, StateBadge } from './MembershipBadges';
import { Card, EmptyState, Table } from './ui/ui';
import styles from './ClientLists.module.css';

type PastRow = TrainerClients['past'][number];

/**
 * A trainer's clients, current and past, for owner and admin (`linkTo` makes names links) and for
 * the trainer themself. Only first name, plan, batch, dates and state: never money or phone.
 */
export function ClientLists({
  data,
  linkTo,
  idPrefix,
}: {
  data: TrainerClients;
  linkTo?: (memberId: string) => string;
  idPrefix: string;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const phoneView = useMediaQuery('(max-width: 767px)');

  const name = (r: ClientRow) =>
    linkTo ? (
      <Link className={styles.name} to={linkTo(r.member.id)}>
        {r.member.firstName}
      </Link>
    ) : (
      <span className={styles.name}>{r.member.firstName}</span>
    );
  const plan = (r: ClientRow) => `${r.plan.modeName} · ${r.plan.name}`;
  const status = (r: ClientRow) => (
    <span className={styles.badges}>
      <StateBadge state={r.state} />
      <RenewalBadge renewal={r.renewal} />
    </span>
  );
  const range = (a: string, b: string) => `${formatDate(a, lang)} – ${formatDate(b, lang)}`;

  const table = (rows: (ClientRow | PastRow)[], past: boolean, label: string) => (
    <Card>
      <Table label={label}>
        <thead>
          <tr>
            <th scope="col">{t('trainers.clientColumns.name')}</th>
            <th scope="col">{t('trainers.clientColumns.plan')}</th>
            <th scope="col">{t('trainers.clientColumns.batch')}</th>
            <th scope="col">
              {t(past ? 'trainers.clientColumns.with' : 'trainers.clientColumns.ends')}
            </th>
            <th scope="col">{t('trainers.clientColumns.status')}</th>
            {past && <th scope="col">{t('trainers.clientColumns.reason')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.member.id}-${'from' in r ? r.from : r.startDate}`}>
              <th scope="row">{name(r)}</th>
              <td>{plan(r)}</td>
              <td>{r.batchLabel ?? '–'}</td>
              <td>{'from' in r ? range(r.from, r.to) : formatDate(r.endDate, lang)}</td>
              <td>{status(r)}</td>
              {'reason' in r && <td>{t(`trainers.reason.${r.reason}`)}</td>}
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );

  const cards = (rows: (ClientRow | PastRow)[]) => (
    <ul className={styles.cards}>
      {rows.map((r) => (
        <Card
          as="li"
          key={`${r.member.id}-${'from' in r ? r.from : r.startDate}`}
          className={styles.card}
        >
          <div className={styles.top}>
            {name(r)}
            {status(r)}
          </div>
          <div className={styles.line}>
            <span>{plan(r)}</span>
            {r.batchLabel && <span>{r.batchLabel}</span>}
          </div>
          <div className={styles.line}>
            {'from' in r ? (
              <span>{t('trainers.withRange', { range: range(r.from, r.to) })}</span>
            ) : (
              <span>{t('members.endsOn', { date: formatDate(r.endDate, lang) })}</span>
            )}
            {'reason' in r && <span>{t(`trainers.reason.${r.reason}`)}</span>}
          </div>
        </Card>
      ))}
    </ul>
  );

  const section = (key: 'current' | 'past', rows: (ClientRow | PastRow)[]) => (
    <section className={styles.section} aria-labelledby={`${idPrefix}-${key}`}>
      <h2 id={`${idPrefix}-${key}`}>{t(`trainers.${key}`, { count: rows.length })}</h2>
      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title={t(`trainers.empty.${key}`)} />
        </Card>
      ) : phoneView ? (
        cards(rows)
      ) : (
        table(
          rows,
          key === 'past',
          t('trainers.tableLabel', { list: t(`trainers.${key}`, { count: rows.length }) }),
        )
      )}
    </section>
  );

  return (
    <div className={styles.wrap}>
      {section('current', data.current)}
      {section('past', data.past)}
    </div>
  );
}
