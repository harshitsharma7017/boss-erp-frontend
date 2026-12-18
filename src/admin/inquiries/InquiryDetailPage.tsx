import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Ban, Info, Pencil, Trash2, UserPlus } from 'lucide-react';
import type { Inquiry } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Button, Card, IconButton } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDate, formatTime, todayIst } from '../../lib/dates';
import { formatPhone } from '../../lib/phone';
import { ConfirmSheet } from '../community/ConfirmSheet';
import { TempPasswordReveal } from '../users/TempPasswordReveal';
import { MembershipSheet } from '../finance/MembershipSheet';
import { EnrollSheet } from './EnrollSheet';
import { FollowUpForm } from './FollowUpForm';
import { DueBadge, InquiryStatusBadge } from './InquiryBadges';
import { InquiryFormSheet } from './InquiryFormSheet';
import { LoseSheet } from './LoseSheet';
import { formatInstantDay } from './inquiryFormat';
import { inquiryErrorMessage } from './inquiryErrors';
import { useInquiry, useInquiryMutations } from './inquiriesQueries';
import styles from './Inquiries.module.css';

const BACK = '/admin/inquiries';

function Summary({ inquiry, onEdit }: { inquiry: Inquiry; onEdit: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const open = inquiry.status === 'new' || inquiry.status === 'follow_up';
  const label = (key: string) => t(`inquiries.detail.labels.${key}`);
  const rows: ([string, ReactNode] | null)[] = [
    inquiry.phone
      ? [
          label('mobile'),
          <a key="tel" href={`tel:${inquiry.phone}`}>
            {formatPhone(inquiry.phone)}
          </a>,
        ]
      : null,
    inquiry.email
      ? [
          label('email'),
          <a key="mail" href={`mailto:${inquiry.email}`}>
            {inquiry.email}
          </a>,
        ]
      : null,
    [label('source'), t(`inquiries.source.${inquiry.source}`)],
    inquiry.campaign ? [label('campaign'), inquiry.campaign] : null,
    inquiry.goal ? [label('goal'), t(`inquiries.goal.${inquiry.goal}`)] : null,
    inquiry.preferredTime ? [label('time'), t(`inquiries.time.${inquiry.preferredTime}`)] : null,
    inquiry.gender ? [label('gender'), t(`buddy.gender.${inquiry.gender}`)] : null,
    inquiry.dateOfBirth ? [label('dob'), formatDate(inquiry.dateOfBirth, lang)] : null,
    open && inquiry.followUpOn ? [label('followUp'), formatDate(inquiry.followUpOn, lang)] : null,
  ];
  const facts = rows.filter((x) => x !== null);

  return (
    <Card as="section" className={styles.summary} aria-labelledby="inq-summary-title">
      <div className={styles.summaryTop}>
        <h2 id="inq-summary-title">{inquiry.name}</h2>
        <div className={styles.badges}>
          <InquiryStatusBadge status={inquiry.status} />
          <DueBadge due={inquiry.due} />
          {open && <IconButton icon={Pencil} label={t('inquiries.detail.edit')} onClick={onEdit} />}
        </div>
      </div>
      <dl className={styles.facts}>
        {facts.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {inquiry.status === 'lost' && (
        <p className={styles.closedNote}>
          {inquiry.lostReason && (
            <span>
              {t('inquiries.detail.lostBecause', {
                reason: t(`inquiries.lostReason.${inquiry.lostReason}`),
              })}
            </span>
          )}
          {inquiry.lostNote && <span className={styles.muted}>{inquiry.lostNote}</span>}
        </p>
      )}
      {inquiry.status === 'enrolled' && inquiry.member && (
        <p className={styles.closedNote}>
          <Link to="/admin/users?role=member">
            {t('inquiries.detail.enrolledAs', { name: inquiry.member.firstName })}
          </Link>
        </p>
      )}
      <p className={inquiry.notes ? styles.notes : styles.muted}>
        {inquiry.notes || t('inquiries.detail.noNotes')}
      </p>
      <p className={styles.hint}>
        {t('inquiries.detail.createdBy', {
          name: inquiry.createdBy.firstName,
          date: formatInstantDay(inquiry.createdAt, lang),
        })}
      </p>
    </Card>
  );
}

/** An existing member has this mobile or email: link the inquiry to them instead of enrolling. */
function MatchBanner({
  inquiry,
  onLinked,
}: {
  inquiry: Inquiry;
  onLinked: (name: string) => void;
}) {
  const { t } = useTranslation();
  const { link } = useInquiryMutations();
  const [error, setError] = useState<string | null>(null);
  if (!inquiry.match) return null;
  const match = inquiry.match;
  return (
    <div role="status" className={styles.banner}>
      <span className={styles.bannerText}>
        <Info size={16} aria-hidden="true" />
        {t('inquiries.detail.matchBanner', { name: match.firstName })}
      </span>
      <Button
        disabled={link.isPending}
        onClick={() => {
          setError(null);
          link.mutate(
            { id: inquiry.id, userId: match.id },
            {
              onSuccess: () => onLinked(match.firstName),
              onError: (err) => setError(inquiryErrorMessage(t, err)),
            },
          );
        }}
      >
        {t('inquiries.detail.link', { name: match.firstName })}
      </Button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

function History({ inquiry }: { inquiry: Inquiry }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const when = (iso: string) => `${formatInstantDay(iso, lang)}, ${formatTime(iso, lang)}`;
  return (
    <Card as="section" className={styles.section} aria-labelledby="inq-history-title">
      <h2 id="inq-history-title">{t('inquiries.detail.history')}</h2>
      <ol className={styles.history}>
        {inquiry.followUps.map((f) => (
          <li key={f.id} className={styles.entry}>
            <span className={styles.entryHead}>
              <span>{when(f.at)}</span>
              <span>{t('inquiries.detail.by', { name: f.by.firstName })}</span>
            </span>
            <p className={styles.entryNote}>{f.note}</p>
            <span className={styles.muted}>
              {t('inquiries.detail.next', { date: formatDate(f.nextFollowUpOn, lang) })}
            </span>
          </li>
        ))}
        <li className={styles.entry}>
          <span className={styles.entryHead}>
            <span>{when(inquiry.createdAt)}</span>
            <span>{t('inquiries.detail.by', { name: inquiry.createdBy.firstName })}</span>
          </span>
          <p className={styles.entryNote}>{t('inquiries.detail.created')}</p>
        </li>
      </ol>
    </Card>
  );
}

/** One inquiry: details, follow-up log, and its actions (Mark lost, Delete for the owner). */
export function InquiryDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const query = useInquiry(id);
  const inquiry = query.data;
  const { remove } = useInquiryMutations();
  const [editing, setEditing] = useState<number | null>(null);
  const [enrolling, setEnrolling] = useState<number | null>(null);
  // The temporary password lives only in this state: shown once, gone on Done, navigation or reload.
  const [reveal, setReveal] = useState<{ email: string; password: string } | null>(null);
  // Right after enrolling: offer to start a membership for the new member.
  const [justEnrolled, setJustEnrolled] = useState(false);
  const [starting, setStarting] = useState(false);
  const [losing, setLosing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const open = inquiry?.status === 'new' || inquiry?.status === 'follow_up';

  const actions = inquiry && (
    <>
      {open && (
        <Button variant="primary" icon={UserPlus} compact onClick={() => setEnrolling(Date.now())}>
          {t('inquiries.detail.enroll')}
        </Button>
      )}
      {open && (
        <Button icon={Ban} compact onClick={() => setLosing(true)}>
          {t('inquiries.detail.lose')}
        </Button>
      )}
      {user?.role === 'owner' && (
        <Button icon={Trash2} compact onClick={() => setDeleting(true)}>
          {t('inquiries.detail.delete')}
        </Button>
      )}
    </>
  );

  return (
    <Page title={inquiry?.name ?? t('inquiries.title')} backTo={BACK} actions={actions}>
      {query.isPending && <Loading />}
      {query.isError &&
        (query.error instanceof ApiError && query.error.status === 404 ? (
          <Card className={styles.summary}>
            <p role="alert">{t('inquiries.detail.notFound')}</p>
            <Link to={BACK}>{t('inquiries.detail.backToList')}</Link>
          </Card>
        ) : (
          <Card className={styles.summary}>
            <p role="alert">{t('inquiries.detail.loadError')}</p>
            <div>
              <Button onClick={() => void query.refetch()}>{t('common.retry')}</Button>
            </div>
          </Card>
        ))}
      {inquiry && (
        <div className={styles.detail}>
          <p role="status" className={styles.notice}>
            {notice}
          </p>
          {reveal && (
            <TempPasswordReveal
              key={reveal.password}
              email={reveal.email}
              password={reveal.password}
              onDone={() => setReveal(null)}
            />
          )}
          {justEnrolled && inquiry.member && (
            <Button variant="primary" onClick={() => setStarting(true)}>
              {t('inquiries.detail.startMembership', { name: inquiry.member.firstName })}
            </Button>
          )}
          {open && (
            <MatchBanner
              inquiry={inquiry}
              onLinked={(name) => setNotice(t('inquiries.detail.linked', { name }))}
            />
          )}
          <Summary inquiry={inquiry} onEdit={() => setEditing(Date.now())} />
          {open && <FollowUpForm inquiryId={inquiry.id} />}
          <History inquiry={inquiry} />
        </div>
      )}

      {inquiry && editing !== null && (
        <InquiryFormSheet
          key={editing}
          open
          inquiry={inquiry}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setNotice(t('inquiries.form.saved'));
          }}
        />
      )}
      {inquiry && enrolling !== null && (
        <EnrollSheet
          key={enrolling}
          open
          inquiry={inquiry}
          onClose={() => setEnrolling(null)}
          onEnrolled={(r) => {
            setEnrolling(null);
            setReveal(r);
            setJustEnrolled(true);
          }}
          onLinked={(member) => {
            setEnrolling(null);
            setNotice(t('inquiries.detail.linked', { name: member.firstName }));
          }}
        />
      )}
      {inquiry?.member && starting && (
        <MembershipSheet
          member={inquiry.member}
          suggestedStart={todayIst()}
          onClose={() => setStarting(false)}
          onSaved={() => {
            setStarting(false);
            setJustEnrolled(false);
            setNotice(t('inquiries.detail.membershipStarted', { name: inquiry.member!.firstName }));
          }}
        />
      )}
      {inquiry && (
        <LoseSheet
          open={losing}
          inquiryId={inquiry.id}
          onClose={() => setLosing(false)}
          onDone={() => setLosing(false)}
        />
      )}
      <ConfirmSheet
        open={deleting}
        title={t('inquiries.delete.title')}
        body={t('inquiries.delete.body')}
        confirmLabel={t('inquiries.delete.confirm')}
        danger
        pending={remove.isPending}
        error={deleteError}
        onClose={() => {
          setDeleting(false);
          setDeleteError(null);
        }}
        onConfirm={() => {
          setDeleteError(null);
          remove.mutate(id, {
            onSuccess: () => void navigate(BACK, { replace: true }),
            onError: (err) => setDeleteError(inquiryErrorMessage(t, err)),
          });
        }}
      />
    </Page>
  );
}
