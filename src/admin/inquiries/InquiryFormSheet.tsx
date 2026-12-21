import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  INQUIRY_GENDERS,
  INQUIRY_CAMPAIGN_MAX,
  INQUIRY_GOALS,
  INQUIRY_NAME_MAX,
  INQUIRY_NOTES_MAX,
  INQUIRY_SOURCES,
  INQUIRY_TIMES,
  INQUIRY_FOLLOW_UP_MAX_DAYS,
  phoneSchema,
  type CreateInquiry,
  type Inquiry,
  type UpdateInquiry,
} from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { addDays, tomorrow, todayIst } from '../../lib/dates';
import { Field, PhoneField } from './InquiryFields';
import { phoneDigits } from './inquiryFormat';
import { errorInquiryId, inquiryErrorMessage, inquiryErrorCode } from './inquiryErrors';
import { useInquiryMutations } from './inquiriesQueries';
import styles from './Inquiries.module.css';

type Fields = {
  name: string;
  phone: string;
  email: string;
  source: string;
  campaign: string;
  goal: string;
  preferredTime: string;
  gender: string;
  dateOfBirth: string;
  notes: string;
  followUpOn: string;
};

const fieldsOf = (i: Inquiry): Fields => ({
  name: i.name,
  phone: phoneDigits(i.phone),
  email: i.email ?? '',
  source: i.source,
  campaign: i.campaign ?? '',
  goal: i.goal ?? '',
  preferredTime: i.preferredTime ?? '',
  gender: i.gender ?? '',
  dateOfBirth: i.dateOfBirth ?? '',
  notes: i.notes,
  followUpOn: i.followUpOn ?? tomorrow(),
});

/** Optional text fields the API lets staff clear (null). */
const CLEARABLE = ['email', 'gender', 'dateOfBirth', 'goal', 'preferredTime'] as const;

/** Sources only the website form and the AI receptionist create; staff cannot pick them for a new inquiry. */
const SYSTEM_SOURCES: readonly string[] = ['website', 'ai_call'];

/**
 * Create or edit an inquiry. A retry reuses the clientId, so a lost response never makes two rows.
 * The page mounts it with a fresh `key` per opening.
 */
export function InquiryFormSheet({
  open,
  inquiry,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** The inquiry to edit; none to create. */
  inquiry: Inquiry | null;
  onClose: () => void;
  onSaved: (inquiry: Inquiry) => void;
}) {
  const { t } = useTranslation();
  const { create, update } = useInquiryMutations();
  const blank: Fields = {
    name: '',
    phone: '',
    email: '',
    source: '',
    campaign: '',
    goal: '',
    preferredTime: '',
    gender: '',
    dateOfBirth: '',
    notes: '',
    followUpOn: tomorrow(),
  };
  const [f, setF] = useState<Fields>(inquiry ? fieldsOf(inquiry) : blank);
  const [failure, setFailure] = useState<{
    message: string;
    existingId: string | null;
    retry: boolean;
  } | null>(null);
  const clientId = useRef(crypto.randomUUID());
  const set = (k: keyof Fields) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const pending = create.isPending || update.isPending;
  const today = todayIst();
  // An overdue date that is left alone must not block saving other changes.
  const minFollowUp =
    inquiry?.followUpOn && inquiry.followUpOn < today ? inquiry.followUpOn : today;

  async function submit() {
    if (pending) return;
    if (!phoneSchema.safeParse(`+91${f.phone}`).success) {
      return setFailure({ message: t('users.invalidPhone'), existingId: null, retry: false });
    }
    setFailure(null);
    try {
      if (inquiry) {
        // Only what changed: an untouched overdue date is not checked against today again.
        const before = fieldsOf(inquiry);
        const body: UpdateInquiry = {};
        if (f.name.trim() !== before.name) body.name = f.name.trim();
        if (f.phone !== before.phone) body.phone = `+91${f.phone}`;
        if (f.source !== before.source) body.source = f.source as Inquiry['source'];
        // A campaign belongs to Meta ads only: leaving that source clears it on the server.
        if (f.source === 'meta_ads' && f.campaign.trim() !== before.campaign) {
          body.campaign = f.campaign.trim() === '' ? null : f.campaign.trim();
        }
        if (f.notes.trim() !== before.notes) body.notes = f.notes.trim();
        if (f.followUpOn !== before.followUpOn) body.followUpOn = f.followUpOn;
        for (const k of CLEARABLE) {
          const value = k === 'email' ? f.email.trim() : f[k];
          if (value !== before[k]) Object.assign(body, { [k]: value === '' ? null : value });
        }
        if (Object.keys(body).length === 0) return onClose();
        const { inquiry: saved } = await update.mutateAsync({ id: inquiry.id, ...body });
        onSaved(saved);
      } else {
        const body: CreateInquiry = {
          clientId: clientId.current,
          name: f.name.trim(),
          phone: `+91${f.phone}`,
          source: f.source as Inquiry['source'],
          ...(f.source === 'meta_ads' && f.campaign.trim() && { campaign: f.campaign.trim() }),
          notes: f.notes.trim(),
          followUpOn: f.followUpOn,
          ...(f.email.trim() && { email: f.email.trim() }),
          ...(f.gender && { gender: f.gender as Inquiry['gender'] & string }),
          ...(f.dateOfBirth && { dateOfBirth: f.dateOfBirth }),
          ...(f.goal && { goal: f.goal as Inquiry['goal'] & string }),
          ...(f.preferredTime && {
            preferredTime: f.preferredTime as Inquiry['preferredTime'] & string,
          }),
        };
        const { inquiry: saved } = await create.mutateAsync(body);
        onSaved(saved);
      }
    } catch (err) {
      const code = inquiryErrorCode(err);
      setFailure({
        message: code ? inquiryErrorMessage(t, err) : t('inquiries.form.failed'),
        existingId: code === 'inquiry_exists' ? errorInquiryId(err) : null,
        retry: code !== 'inquiry_exists',
      });
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={inquiry ? t('inquiries.form.titleEdit') : t('inquiries.form.titleNew')}
      focusTitle
      tall
    >
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field id="inq-name" label={t('inquiries.form.name')}>
          <input
            id="inq-name"
            className={styles.input}
            required
            autoComplete="off"
            maxLength={INQUIRY_NAME_MAX}
            value={f.name}
            onChange={set('name')}
          />
        </Field>
        <PhoneField
          id="inq-phone"
          label={t('inquiries.form.mobile')}
          hint={t('inquiries.form.mobileHint')}
          value={f.phone}
          onChange={(phone) => setF((x) => ({ ...x, phone }))}
        />
        <Field id="inq-email" label={t('inquiries.form.email')}>
          <input
            id="inq-email"
            className={styles.input}
            type="email"
            autoComplete="off"
            value={f.email}
            onChange={set('email')}
          />
        </Field>
        <Field id="inq-source" label={t('inquiries.form.source')}>
          <select
            id="inq-source"
            className={styles.input}
            required
            value={f.source}
            onChange={set('source')}
          >
            <option value="">{t('inquiries.form.sourcePick')}</option>
            {INQUIRY_SOURCES.filter(
              (s) => !SYSTEM_SOURCES.includes(s) || s === inquiry?.source,
            ).map((s) => (
              <option key={s} value={s}>
                {t(`inquiries.source.${s}`)}
              </option>
            ))}
          </select>
        </Field>
        {f.source === 'meta_ads' && (
          <Field
            id="inq-campaign"
            label={t('inquiries.form.campaign')}
            hint={t('inquiries.form.campaignHint')}
          >
            <input
              id="inq-campaign"
              className={styles.input}
              autoComplete="off"
              maxLength={INQUIRY_CAMPAIGN_MAX}
              aria-describedby="inq-campaign-hint"
              value={f.campaign}
              onChange={set('campaign')}
            />
          </Field>
        )}
        <Field id="inq-goal" label={t('inquiries.form.goal')}>
          <select id="inq-goal" className={styles.input} value={f.goal} onChange={set('goal')}>
            <option value="">{t('inquiries.form.notGiven')}</option>
            {INQUIRY_GOALS.map((g) => (
              <option key={g} value={g}>
                {t(`inquiries.goal.${g}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="inq-time" label={t('inquiries.form.time')}>
          <select
            id="inq-time"
            className={styles.input}
            value={f.preferredTime}
            onChange={set('preferredTime')}
          >
            <option value="">{t('inquiries.form.notGiven')}</option>
            {INQUIRY_TIMES.map((x) => (
              <option key={x} value={x}>
                {t(`inquiries.time.${x}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="inq-gender" label={t('inquiries.form.gender')}>
          <select
            id="inq-gender"
            className={styles.input}
            value={f.gender}
            onChange={set('gender')}
          >
            <option value="">{t('inquiries.form.notGiven')}</option>
            {INQUIRY_GENDERS.map((g) => (
              <option key={g} value={g}>
                {t(`buddy.gender.${g}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="inq-dob" label={t('inquiries.form.dob')} hint={t('inquiries.form.dobHint')}>
          <input
            id="inq-dob"
            className={styles.input}
            type="date"
            max={today}
            aria-describedby="inq-dob-hint"
            value={f.dateOfBirth}
            onChange={set('dateOfBirth')}
          />
        </Field>
        <Field
          id="inq-notes"
          label={t('inquiries.form.notes')}
          hint={t('inquiries.form.notesHint')}
        >
          <textarea
            id="inq-notes"
            className={styles.input}
            rows={3}
            maxLength={INQUIRY_NOTES_MAX}
            aria-describedby="inq-notes-hint inq-notes-count"
            value={f.notes}
            onChange={set('notes')}
          />
          <span id="inq-notes-count" className={styles.hint}>
            {t('inquiries.form.counter', { count: f.notes.length, max: INQUIRY_NOTES_MAX })}
          </span>
        </Field>
        <Field id="inq-follow" label={t('inquiries.form.followUpOn')}>
          <input
            id="inq-follow"
            className={styles.input}
            type="date"
            required
            min={minFollowUp}
            max={addDays(today, INQUIRY_FOLLOW_UP_MAX_DAYS)}
            value={f.followUpOn}
            onChange={set('followUpOn')}
          />
        </Field>

        {failure && (
          <div role="alert" className={styles.error}>
            <p>{failure.message}</p>
            {failure.existingId && (
              <p className={styles.errorLinks}>
                <Link to={`/admin/inquiries/${failure.existingId}`}>
                  {t('inquiries.form.openExisting')}
                </Link>
              </p>
            )}
          </div>
        )}
        <div className={styles.actions}>
          <Button onClick={onClose}>{t('inquiries.form.cancel')}</Button>
          <Button type="submit" variant="primary" disabled={pending}>
            {failure?.retry
              ? t('inquiries.form.retry')
              : inquiry
                ? t('inquiries.form.save')
                : t('inquiries.form.create')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
