import { useTranslation } from 'react-i18next';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/ui/ErrorState';
import { useGymQr } from './attendanceQueries';
import styles from './Attendance.module.css';

/** Owner only: the QR code to print and put up at the gym. */
export function GymQrSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const qr = useGymQr(open);
  return (
    <Sheet open={open} onClose={onClose} title={t('attendance.qr.title')}>
      <div className={styles.qr}>
        <p>{t('attendance.qr.hint')}</p>
        {qr.isError && (
          <ErrorState message={t('attendance.qr.loadError')} onRetry={() => void qr.refetch()} />
        )}
        {qr.data && (
          <img
            className={styles.qrImage}
            alt={t('attendance.qr.title')}
            src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.data.svg)}`}
          />
        )}
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => window.print()}>
            {t('attendance.qr.print')}
          </Button>
          <Button onClick={onClose}>{t('attendance.qr.close')}</Button>
        </div>
      </div>
    </Sheet>
  );
}
