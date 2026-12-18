import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Phone } from 'lucide-react';
import { Button, Card } from '../../components/ui/ui';
import { Field, StatusNote } from '../../preview/ui/forms';
import form from '../../preview/ui/Preview.module.css';
import { PreviewActionButton } from '../../preview/ui/PreviewActionSheet';
import { useCallSettings, useSaveCallSettings } from './aiCallQueries';
import styles from './AiCalls.module.css';

/** Owner only: how the receptionist answers. Hours and greeting can be changed here (in memory only). */
export function SettingsTab() {
  const { t } = useTranslation('preview');
  const settings = useCallSettings().data;
  const save = useSaveCallSettings();
  const [from, setFrom] = useState(settings?.from ?? '');
  const [to, setTo] = useState(settings?.to ?? '');
  const [greeting, setGreeting] = useState(settings?.greeting ?? '');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!settings) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!from || !to || to <= from) return setError(t('aiCalls.settings.hoursError'));
    if (!greeting.trim()) return setError(t('aiCalls.settings.greetingError'));
    setError(null);
    save.mutate({ from, to, greeting: greeting.trim() }, { onSuccess: () => setDone(true) });
  };

  return (
    <Card as="section" className={styles.section} aria-labelledby="settings-title">
      <h2 id="settings-title" className={styles.h2}>
        {t('aiCalls.settings.title')}
      </h2>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>{t('aiCalls.settings.receptionist')}</dt>
          <dd>{t('aiCalls.settings.on')}</dd>
        </div>
        <div className={styles.fact}>
          <dt>{t('aiCalls.settings.languages')}</dt>
          <dd>{settings.languages.map((l) => t(`aiCalls.languages.${l}`)).join(', ')}</dd>
        </div>
        <div className={styles.fact}>
          <dt>{t('aiCalls.settings.rule')}</dt>
          <dd>{t('aiCalls.settings.ruleValue')}</dd>
        </div>
        <div className={styles.fact}>
          <dt>{t('aiCalls.settings.handoff')}</dt>
          <dd>{t('aiCalls.settings.handoffValue')}</dd>
        </div>
      </dl>
      <form onSubmit={submit} className={styles.form} noValidate>
        <div className={form.twoCols}>
          <Field id="calls-from" label={t('aiCalls.settings.from')}>
            <input
              id="calls-from"
              type="time"
              className={form.input}
              value={from}
              onChange={(e) => (setFrom(e.target.value), setDone(false))}
            />
          </Field>
          <Field id="calls-to" label={t('aiCalls.settings.to')}>
            <input
              id="calls-to"
              type="time"
              className={form.input}
              value={to}
              onChange={(e) => (setTo(e.target.value), setDone(false))}
            />
          </Field>
        </div>
        <Field id="calls-greeting" label={t('aiCalls.settings.greeting')}>
          <textarea
            id="calls-greeting"
            className={form.input}
            rows={3}
            value={greeting}
            onChange={(e) => (setGreeting(e.target.value), setDone(false))}
          />
        </Field>
        {error && (
          <p role="alert" className={form.error}>
            {error}
          </p>
        )}
        {done && <StatusNote>{t('common.changedNotSaved')}</StatusNote>}
        <div className={styles.buttons}>
          <Button type="submit" variant="primary">
            {t('aiCalls.settings.save')}
          </Button>
          <PreviewActionButton icon={Phone} what={t('aiCalls.settings.testWhat')}>
            {t('aiCalls.settings.test')}
          </PreviewActionButton>
        </div>
      </form>
    </Card>
  );
}
