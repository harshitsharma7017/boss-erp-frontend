import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { INQUIRY_GENDERS, phoneSchema, type Inquiry } from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { todayIst } from '../../lib/dates';
import { Field, PhoneField } from './InquiryFields';
import { firstWord, phoneDigits } from './inquiryFormat';
import { errorMember, inquiryErrorCode, inquiryErrorMessage } from './inquiryErrors';
import { useInquiryMutations } from './inquiriesQueries';
import styles from './Inquiries.module.css';

/**
 * Turn an open inquiry into a member account, with the same rules as Staff Directory. The temporary
 * password goes to the caller (`onEnrolled`), which shows it once and never stores it.
 */
export function EnrollSheet({
  open,
  inquiry,
  onClose,
  onEnrolled,
  onLinked,
}: {
  open: boolean;
  inquiry: Inquiry;
  onClose: () => void;
  onEnrolled: (reveal: { email: string; password: string }) => void;
  onLinked: (member: { id: string; firstName: string }) => void;
}) {
  const { t } = useTranslation();
  const { enroll, link } = useInquiryMutations();
  const [firstName, setFirstName] = useState(firstWord(inquiry.name));
  const [email, setEmail] = useState(inquiry.email ?? '');
  const [phone, setPhone] = useState(phoneDigits(inquiry.phone));
  const [gender, setGender] = useState<string>(inquiry.gender ?? '');
  const [dob, setDob] = useState(inquiry.dateOfBirth ?? '');
  const [error, setError] = useState<unknown>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const code = inquiryErrorCode(error);
  const member = code === 'member_exists' ? errorMember(error) : null;

  function submit() {
    if (!phoneSchema.safeParse(`+91${phone}`).success) {
      return setFormError(t('users.invalidPhone'));
    }
    setFormError(null);
    setError(null);
    enroll.mutate(
      {
        id: inquiry.id,
        email: email.trim(),
        firstName: firstName.trim(),
        phone: `+91${phone}`,
        gender: gender as 'male' | 'female' | 'other',
        dateOfBirth: dob,
      },
      {
        onSuccess: ({ user, temporaryPassword }) =>
          onEnrolled({ email: user.email, password: temporaryPassword }),
        onError: setError,
      },
    );
  }

  return (
    <Sheet open={open} onClose={onClose} title={t('inquiries.enroll.title')} focusTitle tall>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field
          id="enr-first"
          label={t('inquiries.enroll.firstName')}
          hint={t('inquiries.enroll.firstNameHint')}
        >
          <input
            id="enr-first"
            className={styles.input}
            required
            autoComplete="off"
            maxLength={60}
            aria-describedby="enr-first-hint"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </Field>
        <Field id="enr-email" label={t('inquiries.enroll.email')}>
          <input
            id="enr-email"
            className={styles.input}
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <PhoneField
          id="enr-phone"
          label={t('inquiries.enroll.mobile')}
          value={phone}
          onChange={setPhone}
        />
        <Field id="enr-gender" label={t('inquiries.enroll.gender')}>
          <select
            id="enr-gender"
            className={styles.input}
            required
            value={gender}
            onChange={(e) => setGender(e.target.value)}
          >
            <option value="">{t('buddy.form.genderPick')}</option>
            {INQUIRY_GENDERS.map((g) => (
              <option key={g} value={g}>
                {t(`buddy.gender.${g}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="enr-dob"
          label={t('inquiries.enroll.dob')}
          hint={t('users.memberDetails.createHint')}
        >
          <input
            id="enr-dob"
            className={styles.input}
            type="date"
            required
            max={todayIst()}
            aria-describedby="enr-dob-hint"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
          />
        </Field>

        {(formError || !!error) && (
          <div role="alert" className={styles.error}>
            <p>{formError ?? inquiryErrorMessage(t, error)}</p>
            {(member || code === 'already_enrolled') && (
              <p className={styles.errorLinks}>
                {member && (
                  <Button
                    disabled={link.isPending}
                    onClick={() =>
                      link.mutate(
                        { id: inquiry.id, userId: member.id },
                        { onSuccess: () => onLinked(member), onError: setError },
                      )
                    }
                  >
                    {t('inquiries.detail.link', { name: member.firstName })}
                  </Button>
                )}
                {code === 'already_enrolled' && (
                  <Link to="/admin/users?role=member">{t('inquiries.errors.openStaff')}</Link>
                )}
              </p>
            )}
          </div>
        )}
        <div className={styles.actions}>
          <Button onClick={onClose}>{t('inquiries.enroll.cancel')}</Button>
          <Button type="submit" variant="primary" disabled={enroll.isPending}>
            {t('inquiries.enroll.submit')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
