import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  BUDDY_BIO_MAX,
  BUDDY_GENDERS,
  BUDDY_GOALS,
  BUDDY_LEVELS,
  BUDDY_SLOT_TIMES,
  BUDDY_WORKOUT_TYPES,
  type BuddyMe,
  type BuddyProfileInput,
} from '@contract';
import { ChevronDown } from 'lucide-react';
import { Sheet } from '../../../components/Sheet';
import { Page } from '../../../components/ui/Page';
import { Button, Card } from '../../../components/ui/ui';
import { formatSlot } from '../../../lib/dates';
import { useOnline } from '../../../lib/useOnline';
import styles from './Buddy.module.css';
import { EligibilityNotice } from './EligibilityNotice';
import { LoadError, Skeleton } from './QueryState';
import { errorCode, useBuddyMe, useOptOut, useSaveProfile } from './buddyQueries';

/** M2: create or edit the Gym Buddy profile; opt-out lives at the bottom. */
export function BuddyProfileForm() {
  const { t } = useTranslation();
  const me = useBuddyMe();
  return (
    <Page title={t('buddy.title')} backTo="/member/buddy">
      {me.isPending && <Skeleton />}
      {me.isError && <LoadError onRetry={() => void me.refetch()} />}
      {me.data && !me.data.eligibility.ok && me.data.eligibility.reason && (
        <EligibilityNotice reason={me.data.eligibility.reason} />
      )}
      {me.data?.eligibility.ok && <Form me={me.data} />}
    </Page>
  );
}

function Form({ me }: { me: BuddyMe }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const online = useOnline();
  const save = useSaveProfile();
  const optOut = useOptOut();
  const profile = me.profile;
  const editing = !!profile;
  const consented = (location.state as { consented?: boolean } | null)?.consented === true;

  const [goal, setGoal] = useState<string>(profile?.goal ?? BUDDY_GOALS[0]);
  const [usualSlot, setSlot] = useState(profile?.usualSlot ?? '18:00');
  const [workoutType, setWorkout] = useState<string>(
    profile?.workoutType ?? BUDDY_WORKOUT_TYPES[0],
  );
  const [level, setLevel] = useState<string>(profile?.level ?? BUDDY_LEVELS[0]);
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [womenOnly, setWomenOnly] = useState(profile?.womenOnly ?? false);
  const [gender, setGender] = useState('');
  const [consent, setConsent] = useState(consented || editing);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const needsGender = me.gender === null;
  const canSubmit = online && consent && (!needsGender || !!gender) && !save.isPending;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    save.mutate(
      {
        goal,
        usualSlot,
        workoutType,
        level,
        bio: bio.trim(),
        womenOnly: me.womenOnly.available && womenOnly,
        consent: true,
        ...(needsGender && gender ? { gender } : {}),
      } as BuddyProfileInput,
      {
        onSuccess: () => {
          if (editing) setSaved(true);
          else void navigate('/member/buddy');
        },
      },
    );
  };

  const code = errorCode(save.error);
  const errorText = save.isError ? t([`buddy.errors.${code}`, 'buddy.errors.generic']) : null;

  return (
    <Card pad>
      <form className={styles.form} onSubmit={submit}>
        <h2 className={styles.title}>
          {t(editing ? 'buddy.form.titleEdit' : 'buddy.form.titleNew')}
        </h2>

        <label className={styles.cardField}>
          <span className={styles.cardLabel}>{t('buddy.form.goal')}</span>
          <select
            className={styles.cardSelect}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
          >
            {BUDDY_GOALS.map((g) => (
              <option key={g} value={g}>
                {t(`buddy.goal.${g}`)}
              </option>
            ))}
          </select>
          <ChevronDown className={styles.cardChevron} size={18} aria-hidden="true" />
        </label>

        <label className={styles.cardField}>
          <span className={styles.cardLabel}>{t('buddy.form.usualSlot')}</span>
          <select
            className={styles.cardSelect}
            value={usualSlot}
            onChange={(e) => setSlot(e.target.value)}
          >
            {BUDDY_SLOT_TIMES.map((s) => (
              <option key={s} value={s}>
                {formatSlot(s, i18n.language)}
              </option>
            ))}
          </select>
          <ChevronDown className={styles.cardChevron} size={18} aria-hidden="true" />
        </label>

        <fieldset className={styles.chipField}>
          <legend className={styles.chipLegend}>{t('buddy.form.workoutType')}</legend>
          <div className={styles.chips}>
            {BUDDY_WORKOUT_TYPES.map((w) => (
              <label key={w} className={styles.chip}>
                <input
                  type="radio"
                  name="workoutType"
                  className={styles.chipInput}
                  value={w}
                  checked={workoutType === w}
                  onChange={() => setWorkout(w)}
                />
                <span>{t(`buddy.workout.${w}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.chipField}>
          <legend className={styles.chipLegend}>{t('buddy.form.level')}</legend>
          <div className={styles.chips}>
            {BUDDY_LEVELS.map((l) => (
              <label key={l} className={styles.chip}>
                <input
                  type="radio"
                  name="level"
                  className={styles.chipInput}
                  value={l}
                  checked={level === l}
                  onChange={() => setLevel(l)}
                />
                <span>{t(`buddy.level.${l}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className={styles.field}>
          {t('buddy.form.bio')}
          <textarea
            className={styles.input}
            rows={3}
            maxLength={BUDDY_BIO_MAX}
            value={bio}
            aria-describedby="bio-hint bio-count"
            onChange={(e) => setBio(e.target.value)}
          />
          <span id="bio-hint" className={styles.hint}>
            {t('buddy.form.bioHint')}
          </span>
          <span id="bio-count" className={styles.counter}>
            {t('buddy.form.bioCount', { count: bio.length, max: BUDDY_BIO_MAX })}
          </span>
        </label>

        {needsGender && (
          <label className={styles.field}>
            {t('buddy.form.gender')}
            <select
              className={styles.input}
              required
              value={gender}
              aria-describedby="gender-hint"
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="">{t('buddy.form.genderPick')}</option>
              {BUDDY_GENDERS.map((g) => (
                <option key={g} value={g}>
                  {t(`buddy.gender.${g}`)}
                </option>
              ))}
            </select>
            <span id="gender-hint" className={styles.hint}>
              {t('buddy.form.genderHint')}
            </span>
          </label>
        )}

        <div className={styles.field}>
          <label className={styles.check}>
            <input
              type="checkbox"
              role="switch"
              checked={womenOnly && me.womenOnly.available}
              disabled={!me.womenOnly.available}
              aria-describedby="women-hint"
              onChange={(e) => setWomenOnly(e.target.checked)}
            />
            <span>{t('buddy.form.womenOnly')}</span>
          </label>
          <span id="women-hint" className={styles.hint}>
            {me.womenOnly.available
              ? t('buddy.form.womenOnlyHint')
              : t(`buddy.womenOnly.${me.womenOnly.reason ?? 'not_verified'}`)}
          </span>
        </div>

        {!editing && !consented && (
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>{t('buddy.form.consent')}</span>
          </label>
        )}

        {errorText && (
          <p role="alert" className={styles.error}>
            {errorText}
          </p>
        )}
        {saved && <p role="status">{t('buddy.form.saved')}</p>}
        {!online && <p className={styles.muted}>{t('buddy.offline')}</p>}
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={!canSubmit}>
            {t(editing ? 'buddy.form.save' : 'buddy.form.join')}
          </Button>
        </div>
      </form>

      {editing && (
        <div className={styles.danger}>
          <Button variant="danger" disabled={!online} onClick={() => setConfirmOpen(true)}>
            {t('buddy.optOut.open')}
          </Button>
        </div>
      )}

      <Sheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t('buddy.optOut.title')}
      >
        <div className={styles.stack}>
          <p>{t('buddy.optOut.body')}</p>
          {optOut.isError && (
            <p role="alert" className={styles.error}>
              {t('buddy.errors.generic')}
            </p>
          )}
          <div className={styles.actions}>
            <Button
              variant="danger"
              disabled={optOut.isPending || !online}
              onClick={() =>
                optOut.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmOpen(false);
                    void navigate('/member/buddy');
                  },
                })
              }
            >
              {t('buddy.optOut.confirm')}
            </Button>
            <Button onClick={() => setConfirmOpen(false)}>{t('buddy.optOut.cancel')}</Button>
          </div>
        </div>
      </Sheet>
    </Card>
  );
}
