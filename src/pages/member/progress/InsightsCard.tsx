import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Button, Card } from '../../../components/ui/ui';
import { FormSheet } from '../../../preview/ui/forms';
import type { Progress } from '../../../preview/types/progress';
import { PROGRESS_AI_CONSENT_VERSION } from './demoData';
import { useGiveConsent, useSampleInsights } from './progressQueries';
import styles from './Progress.module.css';

/**
 * AI insights: "Show sample insights" asks for the agreement first (kept in memory only), then reveals the
 * fixed sample set in the app language. It never calls an AI. The disclaimer is always shown.
 */
export function InsightsCard({ progress }: { progress: Progress }) {
  const { t, i18n } = useTranslation('preview');
  const insights = useSampleInsights(i18n.language).data;
  const consent = useGiveConsent();
  const [asking, setAsking] = useState(false);
  const [shown, setShown] = useState(false);
  const { consented } = progress.insights;

  return (
    <Card as="section" className={styles.section} aria-labelledby="insights-title">
      <div className={styles.head}>
        <h2 id="insights-title" className={styles.h2}>
          {t('progress.insights.title')}
        </h2>
        {shown ? (
          <Button onClick={() => setShown(false)}>{t('progress.insights.hide')}</Button>
        ) : (
          <Button icon={Sparkles} onClick={() => (consented ? setShown(true) : setAsking(true))}>
            {t('progress.insights.show')}
          </Button>
        )}
      </div>
      <p className={styles.sub}>{t('progress.insights.intro')}</p>
      {shown && insights && (
        <>
          <ul className={styles.insights}>
            {insights.items.map((item) => (
              <li key={item.area}>{item.text}</li>
            ))}
          </ul>
          <p className={styles.step}>
            {t('progress.insights.nextStep')}: {insights.nextStep}
          </p>
          <p className={styles.sub}>{t('progress.insights.sampleNote')}</p>
        </>
      )}
      <p className={styles.disclaimer}>{t('progress.insights.disclaimer')}</p>
      {asking && (
        <FormSheet
          title={t('progress.insights.consentTitle')}
          submitLabel={t('progress.insights.agree')}
          onClose={() => setAsking(false)}
          onSubmit={() => {
            consent.mutate();
            setAsking(false);
            setShown(true);
          }}
        >
          <p>{t('progress.insights.consentBody')}</p>
          <p className={styles.sub}>
            {t('progress.insights.consentVersion', { version: PROGRESS_AI_CONSENT_VERSION })}
          </p>
          <p className={styles.sub}>{t('progress.insights.consentNote')}</p>
        </FormSheet>
      )}
    </Card>
  );
}
