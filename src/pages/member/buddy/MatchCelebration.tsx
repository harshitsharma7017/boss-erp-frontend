import { useTranslation } from 'react-i18next';
import { ArrowLeftRight } from 'lucide-react';
import { Sheet } from '../../../components/Sheet';
import { Avatar, Button } from '../../../components/ui/ui';
import styles from './Celebration.module.css';

/**
 * "It's a match" dialog. It is a native modal dialog, so focus is trapped and Escape closes it;
 * closing marks the match as seen. The entrance animation only runs without reduced-motion.
 */
export function MatchCelebration({
  open,
  myName,
  partnerName,
  onClose,
}: {
  open: boolean;
  myName: string;
  partnerName: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('buddy.match.celebrate')}>
      <div className={styles.body}>
        <div className={styles.pair} aria-hidden="true">
          <Avatar name={myName} xl ring />
          <span className={styles.swap}>
            <ArrowLeftRight size={18} />
          </span>
          <Avatar name={partnerName} xl ring />
        </div>
        <p>{t('buddy.match.celebrateBody', { name: partnerName })}</p>
        <Button variant="primary" onClick={onClose} autoFocus>
          {t('buddy.match.close')}
        </Button>
      </div>
    </Sheet>
  );
}
