import { useTranslation } from 'react-i18next';
import { QrCode } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { useGymQr } from './attendanceQueries';
import styles from './Attendance.module.css';

/** Owner only: the QR code to print and put up at the gym. */
export function GymQrSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const qr = useGymQr(open);
  return (
    <Sheet open={open} onClose={onClose} title={t('attendance.qr.title')}>
      <div className={styles.qr}>
        <p className={styles.qrHint}>
          <QrCode size={16} className={styles.qrIcon} aria-hidden="true" />
          {t('attendance.qr.hint')}
        </p>
        {qr.isError && <p role="alert">{t('attendance.qr.loadError')}</p>}
        {qr.data && (
          <div className={styles.qrFrame}>
            <img
              className={styles.qrImage}
              alt={t('attendance.qr.title')}
              src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.data.svg)}`}
            />
          </div>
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
