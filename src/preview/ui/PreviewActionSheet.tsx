import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import styles from './Notice.module.css';

/**
 * Opens when a preview button that would really reach someone (message, call, share) is pressed.
 * Says plainly that nothing happened. `what` finishes the sentence "this button will ...".
 * It changes nothing and writes no log row. Focus returns to the button that opened it.
 */
export function PreviewActionSheet({
  open,
  onClose,
  what,
}: {
  open: boolean;
  onClose: () => void;
  what: string;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('preview.action.title')}>
      <div className={styles.sheetBody}>
        <p>{t('preview.action.body', { what })}</p>
        <div className={styles.sheetActions}>
          <Button variant="primary" onClick={onClose}>
            {t('preview.action.close')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

/** A Button that keeps its real label and opens the "Not sent" sheet instead of acting. */
export function PreviewActionButton({
  what,
  children,
  ...button
}: { what: string } & Omit<ComponentProps<typeof Button>, 'onClick'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...button} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <PreviewActionSheet open={open} onClose={() => setOpen(false)} what={what} />
    </>
  );
}
