import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { PROGRESS_AI_CONSENT_VERSION, type InsightLang, type Progress } from '@contract';
import { Button, Card } from '../../../components/ui/ui';
import { ApiError } from '../../../lib/apiError';
import { FormSheet, StatusNote } from '../../../preview/ui/forms';
import { useGenerateInsights, useGiveConsent, useWithdrawConsent } from './progressQueries';
import styles from './Progress.module.css';

/**
 * AI suggestions. The server decides everything: whether the AI is on, the 18+ gate, the agreement and
 * the one set a day. "Get today's suggestions" asks for the agreement first, then for today's set in the
 * app language (stored after the first call). The disclaimer is always shown.
 */
export function InsightsCard({ progress }: { progress: Progress }) {
  const { t, i18n } = useTranslation('preview');
  const lang: InsightLang = i18n.language === 'hi' ? 'hi' : 'en';
  const consent = useGiveConsent();
  const withdraw = useWithdrawConsent();
  const generate = useGenerateInsights();
  const [asking, setAsking] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { available, eligibility, consented, today } = progress.insights;
  const stored = today?.lang === lang ? today : null;
  const set = (generate.data?.lang === lang ? generate.data : null) ?? (consented ? stored : null);
  const busy = consent.isPending || generate.isPending;
  const failed = generate.error ?? consent.error;

  const get = () => generate.mutate(lang);
  const blocked = !available
    ? t('progress.insights.off')
    : eligibility === 'under_18'
      ? t('progress.insights.under18')
      : eligibility === 'age_unknown'
        ? t('progress.insights.ageUnknown')
        : null;

  return (
    <Card as="section" className={styles.section} aria-labelledby="insights-title">
      <div className={styles.head}>
        <h2 id="insights-title" className={styles.h2}>
          {t('progress.insights.title')}
        </h2>
        {!blocked &&
          (set && !hidden ? (
            <Button onClick={() => setHidden(true)}>{t('progress.insights.hide')}</Button>
          ) : (
            <Button
              icon={Sparkles}
              disabled={busy}
              onClick={() => {
                setHidden(false);
                if (consented) get();
                else setAsking(true);
              }}
            >
              {t('progress.insights.show')}
            </Button>
          ))}
      </div>
      <p className={styles.sub}>{t('progress.insights.intro')}</p>
      {blocked && <p className={styles.sub}>{blocked}</p>}
      {busy && (
        <p role="status" className={styles.sub}>
          {t('progress.insights.loading')}
        </p>
      )}
      {failed && !busy && (
        <p role="alert" className={styles.sub}>
          {failed instanceof ApiError && failed.status < 500 && failed.status !== 401
            ? failed.message
            : t('progress.insights.failed')}
        </p>
      )}
      {withdraw.isSuccess && !consented && (
        <StatusNote>{t('progress.insights.stopped')}</StatusNote>
      )}
      {set && !hidden && (
        <>
          <ul className={styles.insights}>
            {set.items.map((item, i) => (
              <li key={i}>{item.text}</li>
            ))}
          </ul>
          <p className={styles.step}>
            {t('progress.insights.nextStep')}: {set.nextStep}
          </p>
          <p className={styles.sub}>{t('progress.insights.dailyNote')}</p>
        </>
      )}
      <p className={styles.disclaimer}>{t('progress.insights.disclaimer')}</p>
      {consented && (
        <Button
          size="sm"
          disabled={withdraw.isPending}
          onClick={() => withdraw.mutate(undefined, { onSuccess: () => generate.reset() })}
        >
          {t('progress.insights.stop')}
        </Button>
      )}
      {asking && (
        <FormSheet
          title={t('progress.insights.consentTitle')}
          submitLabel={t('progress.insights.agree')}
          onClose={() => setAsking(false)}
          onSubmit={() => {
            setAsking(false);
            consent.mutate(undefined, { onSuccess: get });
          }}
        >
          <p>{t('progress.insights.consentBody')}</p>
          <p className={styles.sub}>
            {t('progress.insights.consentVersion', { version: PROGRESS_AI_CONSENT_VERSION })}
          </p>
        </FormSheet>
      )}
    </Card>
  );
}
