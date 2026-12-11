import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { UserListItem } from '@contract';
import { Sheet } from '../../components/Sheet';
import { Badge, Button } from '../../components/ui/ui';
import { api } from '../../lib/api';
import { formatDate, todayIst } from '../../lib/dates';
import { ConfirmSheet } from '../community/ConfirmSheet';
import { useFeedRestriction } from '../community/communityQueries';
import { useUnrestrict } from '../moderation/moderationQueries';
import styles from '../Users.module.css';

const GENDERS = ['female', 'male', 'other'] as const;

/** Staff edit a member's gender and date of birth and verify women-only matching in person. */
export function MemberDetailsSheet({
  user,
  onClose,
}: {
  user: UserListItem | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={!!user}
      onClose={onClose}
      title={t('users.memberDetails.title', { name: user?.firstName ?? '' })}
    >
      {user?.memberDetails && <Body user={user} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ user, onClose }: { user: UserListItem; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const d = user.memberDetails!;
  const [gender, setGender] = useState<string>(d.gender ?? '');
  const [dob, setDob] = useState(d.dateOfBirth ?? '');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const done = () => queryClient.invalidateQueries({ queryKey: ['users'] });
  const failed = () => setMessage({ ok: false, text: t('users.memberDetails.error') });

  const save = useMutation({
    mutationFn: () =>
      api(`/users/${user.id}/member-details`, {
        method: 'PATCH',
        body: {
          ...(gender && gender !== d.gender ? { gender } : {}),
          ...(dob && dob !== d.dateOfBirth ? { dateOfBirth: dob } : {}),
        },
      }),
    onSuccess: () => {
      setMessage({ ok: true, text: t('users.memberDetails.saved') });
      void done();
    },
    onError: failed,
  });
  const verify = useMutation({
    mutationFn: (on: boolean) =>
      api(`/users/${user.id}/women-only-verification`, { method: on ? 'POST' : 'DELETE' }),
    onSuccess: () => void done(),
    onError: failed,
  });

  const unrestrict = useUnrestrict();
  const feed = useFeedRestriction();
  const [pausing, setPausing] = useState(false);
  const changed = (gender && gender !== d.gender) || (dob && dob !== d.dateOfBirth);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    save.mutate();
  };

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <label htmlFor="md-gender">{t('users.memberDetails.gender')}</label>
      <select
        id="md-gender"
        className={styles.input}
        value={gender}
        onChange={(e) => setGender(e.target.value)}
      >
        <option value="">{t('users.memberDetails.genderNone')}</option>
        {GENDERS.map((g) => (
          <option key={g} value={g}>
            {t(`buddy.gender.${g}`)}
          </option>
        ))}
      </select>
      <label htmlFor="md-dob">{t('users.memberDetails.dob')}</label>
      <input
        id="md-dob"
        type="date"
        className={styles.input}
        max={todayIst()}
        value={dob}
        aria-describedby="md-dob-hint"
        onChange={(e) => setDob(e.target.value)}
      />
      <p id="md-dob-hint" className={styles.note}>
        {t('users.memberDetails.dobHint')}
      </p>

      <h3>{t('users.memberDetails.womenOnly')}</h3>
      {d.gender === 'female' ? (
        <>
          <p className={styles.note}>
            {d.womenOnlyVerified ? (
              <Badge tone="success" dot>
                {t('users.memberDetails.verifiedHint')}
              </Badge>
            ) : (
              t('users.memberDetails.verifiedHint')
            )}
          </p>
          <div className={styles.row}>
            <Button
              disabled={verify.isPending}
              variant={d.womenOnlyVerified ? 'secondary' : 'primary'}
              onClick={() => verify.mutate(!d.womenOnlyVerified)}
            >
              {d.womenOnlyVerified
                ? t('users.memberDetails.unverify')
                : t('users.memberDetails.verify')}
            </Button>
          </div>
        </>
      ) : (
        <p className={styles.note}>{t('users.memberDetails.needsFemale')}</p>
      )}

      <h3>{t('users.memberDetails.buddy')}</h3>
      <p className={styles.note}>
        {d.buddyRestricted
          ? t('users.memberDetails.restricted')
          : d.buddyOptedIn
            ? t('users.memberDetails.optedIn')
            : t('users.memberDetails.notOptedIn')}
      </p>
      {d.buddyRestricted && (
        <div className={styles.row}>
          <Button
            disabled={unrestrict.isPending}
            onClick={() =>
              unrestrict.mutate(user.id, {
                onSuccess: () =>
                  setMessage({ ok: true, text: t('users.memberDetails.unrestricted') }),
                onError: () =>
                  setMessage({ ok: false, text: t('users.memberDetails.unrestrictError') }),
              })
            }
          >
            {t('users.memberDetails.unrestrict')}
          </Button>
        </div>
      )}

      <h3>{t('users.memberDetails.community')}</h3>
      <p className={styles.note}>
        {d.feedRestrictedAt
          ? t('community.paused', {
              date: formatDate(todayIst(new Date(d.feedRestrictedAt)), i18n.language),
            })
          : t('community.pauseHint')}
      </p>
      <div className={styles.row}>
        {d.feedRestrictedAt ? (
          <Button
            disabled={feed.isPending}
            onClick={() =>
              feed.mutate(
                { memberId: user.id, restrict: false },
                {
                  onSuccess: () => setMessage({ ok: true, text: t('community.resumeDone') }),
                  onError: () => setMessage({ ok: false, text: t('community.errors.generic') }),
                },
              )
            }
          >
            {t('community.resume')}
          </Button>
        ) : (
          <Button onClick={() => setPausing(true)}>{t('community.pause')}</Button>
        )}
      </div>
      <ConfirmSheet
        open={pausing}
        title={t('community.confirmPause.title', { name: user.firstName })}
        body={t('community.confirmPause.body')}
        confirmLabel={t('community.confirmPause.confirm')}
        danger
        pending={feed.isPending}
        error={feed.isError ? t('community.errors.generic') : null}
        onClose={() => setPausing(false)}
        onConfirm={() =>
          feed.mutate(
            { memberId: user.id, restrict: true },
            {
              onSuccess: () => {
                setPausing(false);
                setMessage({ ok: true, text: t('community.pauseDone') });
              },
            },
          )
        }
      />

      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={message.ok ? styles.note : styles.error}
        >
          {message.text}
        </p>
      )}
      <div className={styles.row}>
        <Button type="submit" variant="primary" disabled={!changed || save.isPending}>
          {t('users.memberDetails.save')}
        </Button>
        <Button onClick={onClose}>{t('users.done')}</Button>
      </div>
    </form>
  );
}
