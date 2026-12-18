import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { phoneSchema } from '@contract';
import { Button } from '../components/ui/ui';
import { Field, StatusNote } from '../preview/ui/forms';
import form from '../preview/ui/Preview.module.css';
import { GOALS, SITE, TIMES, type EnquiryInput } from './demoData';
import { useSubmitEnquiry } from './siteQueries';
import styles from './Site.module.css';

const EMPTY: EnquiryInput = {
  name: '',
  mobile: '',
  goal: '',
  time: '',
  message: '',
  consent: false,
  website: '',
};

type Errors = Partial<Record<'name' | 'mobile' | 'consent', string>>;

/**
 * The enquiry form. It checks the fields here, then says plainly that nothing was sent. The values stay so
 * the visitor can copy them. There is no network call: the real submit needs a public endpoint first.
 */
export function EnquiryForm() {
  const { t } = useTranslation('preview');
  const submit = useSubmitEnquiry();
  const [values, setValues] = useState<EnquiryInput>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [notSent, setNotSent] = useState(false);
  const set = <K extends keyof EnquiryInput>(key: K, value: EnquiryInput[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setNotSent(false);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (values.name.trim().length < 2) next.name = t('site.form.nameError');
    if (!phoneSchema.safeParse(`+91${values.mobile}`).success)
      next.mobile = t('site.form.mobileError');
    if (!values.consent) next.consent = t('site.form.consentError');
    setErrors(next);
    if (Object.keys(next).length > 0) return setNotSent(false);
    submit.mutate(values, { onSuccess: () => setNotSent(true) });
  };

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate aria-label={t('site.form.title')}>
      <Field id="enq-name" label={t('site.form.name')}>
        <input
          id="enq-name"
          className={form.input}
          autoComplete="name"
          value={values.name}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'enq-name-error' : undefined}
          onChange={(e) => set('name', e.target.value)}
        />
        {errors.name && (
          <p id="enq-name-error" role="alert" className={styles.error}>
            {errors.name}
          </p>
        )}
      </Field>
      <Field id="enq-mobile" label={t('site.form.mobile')}>
        <div className={styles.phoneRow}>
          <span className={styles.prefix} aria-hidden="true">
            +91
          </span>
          <input
            id="enq-mobile"
            className={form.input}
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="9XXXXXXXXX"
            value={values.mobile}
            aria-invalid={errors.mobile ? true : undefined}
            aria-describedby={errors.mobile ? 'enq-mobile-error' : undefined}
            onChange={(e) => set('mobile', e.target.value.replace(/\D/g, ''))}
          />
        </div>
        {errors.mobile && (
          <p id="enq-mobile-error" role="alert" className={styles.error}>
            {errors.mobile}
          </p>
        )}
      </Field>
      <div className={form.twoCols}>
        <Field id="enq-goal" label={t('site.form.goal')}>
          <select
            id="enq-goal"
            className={form.input}
            value={values.goal}
            onChange={(e) => set('goal', e.target.value as EnquiryInput['goal'])}
          >
            <option value="">{t('site.form.notSure')}</option>
            {GOALS.map((g) => (
              <option key={g} value={g}>
                {t(`site.form.goals.${g}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="enq-time" label={t('site.form.time')}>
          <select
            id="enq-time"
            className={form.input}
            value={values.time}
            onChange={(e) => set('time', e.target.value as EnquiryInput['time'])}
          >
            <option value="">{t('site.form.noPreference')}</option>
            {TIMES.map((x) => (
              <option key={x} value={x}>
                {t(`site.form.times.${x}`)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="enq-message" label={t('site.form.message')}>
        <textarea
          id="enq-message"
          className={form.input}
          rows={3}
          maxLength={SITE.messageMax}
          value={values.message}
          onChange={(e) => set('message', e.target.value)}
        />
        <p className={styles.counter}>
          {t('site.form.counter', { n: values.message.length, max: SITE.messageMax })}
        </p>
      </Field>
      <div className={styles.trap} aria-hidden="true">
        <label>
          {t('site.form.trap')}
          <input
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={values.website}
            onChange={(e) => set('website', e.target.value)}
          />
        </label>
      </div>
      <div>
        <label className={form.check}>
          <input
            type="checkbox"
            checked={values.consent}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? 'enq-consent-error' : undefined}
            onChange={(e) => set('consent', e.target.checked)}
          />
          {t('site.form.consent')}
        </label>
        {errors.consent && (
          <p id="enq-consent-error" role="alert" className={styles.error}>
            {errors.consent}
          </p>
        )}
      </div>
      {notSent && <StatusNote>{t('site.form.notSent')}</StatusNote>}
      <div>
        <Button type="submit" variant="primary">
          {t('site.form.submit')}
        </Button>
      </div>
    </form>
  );
}
