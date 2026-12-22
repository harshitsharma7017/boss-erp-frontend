import { useTranslation } from 'react-i18next';
import { Card } from '../../../components/ui/ui';
import { Page } from '../../../components/ui/Page';
import { BadgesCard } from './BadgesCard';
import { InsightsCard } from './InsightsCard';
import { useProgress } from './progressQueries';
import { WeightCard } from './WeightCard';
import styles from './Progress.module.css';

/** Member progress: weight, attendance, diet, AI suggestions and badges, all from GET /members/me/progress. */
export default function ProgressPage() {
  const { t } = useTranslation('preview');
  const query = useProgress();
  const progress = query.data;
  if (!progress) {
    return (
      <Page title={t('progress.title')}>
        {query.isError ? (
          <p role="alert">{t('common.loadError')}</p>
        ) : (
          <p className={styles.sub}>{t('common.loading')}</p>
        )}
      </Page>
    );
  }
  const { attendance, diet } = progress;
  return (
    <Page title={t('progress.title')}>
      <div className={styles.page}>
        <WeightCard progress={progress} />
        <Card as="section" className={styles.section} aria-labelledby="att-title">
          <h2 id="att-title" className={styles.h2}>
            {t('progress.attendance.title')}
          </h2>
          <ul className={styles.lines}>
            <li>
              {t('progress.attendance.visits', {
                n: attendance.visits30,
                prev: attendance.visitsPrev30,
              })}
            </li>
            <li>{t('progress.attendance.streak', { n: attendance.streak })}</li>
          </ul>
        </Card>
        <Card as="section" className={styles.section} aria-labelledby="diet-title">
          <h2 id="diet-title" className={styles.h2}>
            {t('progress.diet.title')}
          </h2>
          <ul className={styles.lines}>
            <li>{t('progress.diet.logged', { n: diet.logged7 })}</li>
            <li>{t('progress.diet.onGoal', { n: diet.onGoal7 })}</li>
            <li>{t('progress.diet.protein', { n: diet.proteinDays30 })}</li>
          </ul>
        </Card>
        <InsightsCard progress={progress} />
        <BadgesCard progress={progress} />
      </div>
    </Page>
  );
}
