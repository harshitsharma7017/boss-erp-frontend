import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import { Button, Card, EmptyState } from '../../../components/ui/ui';
import styles from './Buddy.module.css';

/** Loading placeholder for a card-sized block; announced once as a status. */
export function Skeleton() {
  const { t } = useTranslation();
  return (
    <Card>
      <div className={styles.skeleton} role="status" aria-label={t('app.loading')}>
        <span className={styles.bar} />
        <span className={styles.bar} />
        <span className={styles.bar} />
      </div>
    </Card>
  );
}

/** Error state with a Retry button. */
export function LoadError({ onRetry, message }: { onRetry: () => void; message?: string }) {
  const { t } = useTranslation();
  return (
    <Card>
      <EmptyState icon={TriangleAlert} title={message ?? t('buddy.loadError')}>
        <Button onClick={onRetry}>{t('common.retry')}</Button>
      </EmptyState>
    </Card>
  );
}
