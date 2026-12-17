import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import type { MemberDetail, MembershipResponse, MembershipSummary, PaymentRow } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { formatPhone } from '../../lib/phone';
import {
  CurrentMembership,
  MembershipHistory,
  PaymentsList,
  TrainerHistory,
} from './MemberSections';
import { MembershipEditSheet } from './MembershipEditSheet';
import { MembershipSheet } from './MembershipSheet';
import { PaymentSheet } from './PaymentSheet';
import { VoidSheet } from './VoidSheet';
import { useMemberDetail, useMembershipMutations, usePaymentMutations } from './financeQueries';
import styles from './Finance.module.css';

type Sheet =
  | { kind: 'start' | 'existing' }
  | { kind: 'renew' | 'pay' | 'edit' | 'voidMembership'; m: MembershipSummary }
  | { kind: 'voidPayment'; p: PaymentRow };

/** The membership shown first: the active one, else the next upcoming, else the newest live one. */
function currentOf(memberships: MemberDetail['memberships']): MembershipSummary | null {
  const live = memberships.filter((m) => !m.voided && m.state !== 'void');
  return (
    live.find((m) => m.state === 'active') ??
    live
      .filter((m) => m.state === 'upcoming')
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ??
    live[0] ??
    null
  );
}

/** Owner and admin: one member's memberships as a chain, payments with receipts, and trainer history. */
export function MemberDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const detail = useMemberDetail(id);
  const { void: voidMembership } = useMembershipMutations();
  const { void: voidPayment } = usePaymentMutations();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [overLimit, setOverLimit] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const close = () => setSheet(null);

  const data = detail.data;
  const current = data ? currentOf(data.memberships) : null;
  const hasLive = !!current;

  const saved = (message: string) => (r: MembershipResponse) => {
    close();
    setNotice(message);
    setOverLimit(
      r.warnings.includes('trainer_over_limit') ? (r.membership.trainer?.firstName ?? '') : null,
    );
  };

  return (
    <Page title={t('members.detail.title')} backTo="/admin/members">
      {detail.isPending && <Loading />}
      {detail.isError && (
        <Card className={`${styles.alert} ${styles.filters}`}>
          <p role="alert">
            {t(
              (detail.error as { status?: number }).status === 404
                ? 'members.detail.notFound'
                : 'finance.loadError',
            )}
          </p>
          <Button onClick={() => void detail.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {data && (
        <div className={styles.detail}>
          <p role="status" className={styles.notice}>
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

          <Card as="section" className={styles.section} aria-labelledby="md-name">
            <div className={styles.summaryTop}>
              <h2 id="md-name">{data.member.firstName}</h2>
              <Badge tone={data.member.status === 'active' ? 'success' : 'critical'} dot>
                {t(`users.statuses.${data.member.status}`)}
              </Badge>
            </div>
            <dl className={styles.facts}>
              <div>
                <dt>{t('members.detail.mobile')}</dt>
                <dd>
                  {data.member.phone ? (
                    <a className={styles.tel} href={`tel:${data.member.phone}`}>
                      {formatPhone(data.member.phone)}
                    </a>
                  ) : (
                    '–'
                  )}
                </dd>
              </div>
              <div>
                <dt>{t('members.detail.email')}</dt>
                <dd>{data.member.email}</dd>
              </div>
            </dl>
            <div className={styles.actions}>
              {!hasLive && (
                <Button variant="primary" onClick={() => setSheet({ kind: 'start' })}>
                  {t('members.detail.start')}
                </Button>
              )}
              {isOwner && (
                <Button onClick={() => setSheet({ kind: 'existing' })}>
                  {t('members.detail.existing')}
                </Button>
              )}
            </div>
          </Card>

          {current ? (
            <CurrentMembership
              m={current}
              isOwner={isOwner}
              onRenew={() => setSheet({ kind: 'renew', m: current })}
              onPay={() => setSheet({ kind: 'pay', m: current })}
              onEdit={() => setSheet({ kind: 'edit', m: current })}
              onVoid={() => setSheet({ kind: 'voidMembership', m: current })}
            />
          ) : (
            <Card as="section" className={styles.section}>
              <p className={styles.muted}>{t('members.detail.noMembership')}</p>
            </Card>
          )}
          {data.memberships.length > 0 && <MembershipHistory memberships={data.memberships} />}
          <PaymentsList
            payments={data.payments}
            isOwner={isOwner}
            onVoid={(p) => setSheet({ kind: 'voidPayment', p })}
          />
          <TrainerHistory assignments={data.assignments} />

          {sheet?.kind === 'start' && (
            <MembershipSheet
              member={data.member}
              suggestedStart={data.suggestedStart}
              onClose={close}
              onSaved={saved(t('members.detail.savedMembership'))}
            />
          )}
          {sheet?.kind === 'existing' && (
            <MembershipSheet
              existing
              member={data.member}
              suggestedStart={data.suggestedStart}
              onClose={close}
              onSaved={saved(t('members.detail.savedMembership'))}
            />
          )}
          {sheet?.kind === 'renew' && (
            <MembershipSheet
              member={data.member}
              suggestedStart={data.suggestedStart}
              renewFrom={sheet.m}
              onClose={close}
              onSaved={saved(t('members.detail.savedRenewal'))}
            />
          )}
          {sheet?.kind === 'edit' && (
            <MembershipEditSheet
              membership={sheet.m}
              onClose={close}
              onSaved={saved(t('members.detail.savedChange'))}
            />
          )}
          {sheet?.kind === 'pay' && (
            <PaymentSheet
              membership={sheet.m}
              onClose={close}
              onSaved={(r) => {
                close();
                setOverLimit(null);
                setNotice(t('members.detail.savedPayment', { receipt: r.payment.receiptNo }));
              }}
            />
          )}
          {sheet?.kind === 'voidMembership' && (
            <VoidSheet
              title={t('members.detail.voidMembership')}
              intro={t('members.detail.voidMembershipIntro')}
              pending={voidMembership.isPending}
              error={voidMembership.error}
              onClose={() => {
                voidMembership.reset();
                close();
              }}
              onVoid={(reason) =>
                voidMembership.mutate(
                  { id: sheet.m.id, reason },
                  {
                    onSuccess: () => {
                      close();
                      setNotice(t('members.detail.voidedMembership'));
                    },
                  },
                )
              }
            />
          )}
          {sheet?.kind === 'voidPayment' && (
            <VoidSheet
              title={t('members.detail.voidPayment')}
              intro={t('members.detail.voidPaymentIntro', { receipt: sheet.p.receiptNo })}
              pending={voidPayment.isPending}
              error={voidPayment.error}
              onClose={() => {
                voidPayment.reset();
                close();
              }}
              onVoid={(reason) =>
                voidPayment.mutate(
                  { id: sheet.p.id, reason },
                  {
                    onSuccess: () => {
                      close();
                      setNotice(t('members.detail.voidedPayment', { receipt: sheet.p.receiptNo }));
                    },
                  },
                )
              }
            />
          )}
        </div>
      )}
    </Page>
  );
}
