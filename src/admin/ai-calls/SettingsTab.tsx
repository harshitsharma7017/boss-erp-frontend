import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CALL_GREETING_MAX, CALL_LANGS, type CallSettings } from '@contract';
import { Button, Card } from '../../components/ui/ui';
import { Field } from '../../preview/ui/forms';
import form from '../../preview/ui/Preview.module.css';
import { useOutcome } from '../../preview/ui/outcome';
import { useCallSettings, useSaveCallSettings } from './aiCallQueries';
import styles from './AiCalls.module.css';

/** Owner only: whether and how the receptionist answers. */
export function SettingsTab() {
  const { t } = useTranslation('preview');
  const query = useCallSettings();
  if (query.isError) return <p role="alert">{t('common.loadError')}</p>;
  if (!query.data) return <p className={styles.sub}>{t('common.loading')}</p>;
  return <SettingsForm initial={query.data} />;
}

function SettingsForm({ initial }: { initial: CallSettings }) {
  const { t } = useTranslation('preview');
  const save = useSaveCallSettings();
  const outcome = useOutcome();
  const [s, setS] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof CallSettings>(key: K, value: CallSettings[K]) => {
    setS((prev) => ({ ...prev, [key]: value }));
    outcome.clear();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!s.hoursFrom || !s.hoursTo || s.hoursTo <= s.hoursFrom)
      return setError(t('aiCalls.settings.hoursError'));
    if (s.languages.length === 0) return setError(t('aiCalls.settings.languagesError'));
    if (!s.greeting.trim()) return setError(t('aiCalls.settings.greetingError'));
    setError(null);
    const { handoff: _handoff, ...patch } = { ...s, greeting: s.greeting.trim() };
    save.mutate(patch, outcome.report('saved'));
  };

  return (
    <Card as="section" className={styles.section} aria-labelledby="settings-title">
      <h2 id="settings-title" className={styles.h2}>
        {t('aiCalls.settings.title')}
      </h2>
      <form onSubmit={submit} className={styles.form} noValidate>
        <label className={form.check}>
          <input
            type="checkbox"
            checked={s.enabled}
            onChange={(e) => set('enabled', e.target.checked)}
          />
          {t('aiCalls.settings.enabled')}
        </label>
        <div className={form.twoCols}>
          <Field id="calls-from" label={t('aiCalls.settings.from')}>
            <input
              id="calls-from"
              type="time"
              className={form.input}
              value={s.hoursFrom}
              onChange={(e) => set('hoursFrom', e.target.value)}
            />
          </Field>
          <Field id="calls-to" label={t('aiCalls.settings.to')}>
            <input
              id="calls-to"
              type="time"
              className={form.input}
              value={s.hoursTo}
              onChange={(e) => set('hoursTo', e.target.value)}
            />
          </Field>
        </div>
        <fieldset className={form.field}>
          <legend className={form.legend}>{t('aiCalls.settings.languages')}</legend>
          {CALL_LANGS.map((l) => (
            <label key={l} className={form.check}>
              <input
                type="checkbox"
                checked={s.languages.includes(l)}
                onChange={(e) =>
                  set(
                    'languages',
                    e.target.checked
                      ? CALL_LANGS.filter((x) => x === l || s.languages.includes(x))
                      : s.languages.filter((x) => x !== l),
                  )
                }
              />
              {t(`aiCalls.languages.${l}`)}
            </label>
          ))}
        </fieldset>
        <Field
          id="calls-greeting"
          label={t('aiCalls.settings.greeting')}
          hint={t('aiCalls.settings.greetingHint')}
        >
          <textarea
            id="calls-greeting"
            className={form.input}
            rows={3}
            maxLength={CALL_GREETING_MAX}
            aria-describedby="calls-greeting-hint"
            value={s.greeting}
            onChange={(e) => set('greeting', e.target.value)}
          />
        </Field>
        <label className={form.check}>
          <input
            type="checkbox"
            checked={s.neverQuoteFees}
            onChange={(e) => set('neverQuoteFees', e.target.checked)}
          />
          {t('aiCalls.settings.neverQuoteFees')}
        </label>
        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt>{t('aiCalls.settings.handoff')}</dt>
            <dd>{t('aiCalls.settings.handoffValue')}</dd>
          </div>
        </dl>
        {error && (
          <p role="alert" className={form.error}>
            {error}
          </p>
        )}
        {outcome.view}
        <div className={styles.buttons}>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {t('aiCalls.settings.save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
