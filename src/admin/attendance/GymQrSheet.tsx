import { useTranslation } from 'react-i18next';
import { Sheet } from '../../components/Sheet';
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
        {qr.isError && <p role="alert">{t('attendance.qr.loadError')}</p>}
        {qr.data && (
          <img
            className={styles.qrImage}
            alt={t('attendance.qr.title')}
            src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.data.svg)}`}
          />
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => window.print()}>
            {t('attendance.qr.print')}
          </button>
          <button type="button" className={styles.secondary} onClick={onClose}>
            {t('attendance.qr.close')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
