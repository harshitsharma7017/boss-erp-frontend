import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import styles from './Notice.module.css';

/** One quiet note at the top of a member preview page and of /site. Not dismissible. */
export function PreviewNotice({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <p role="note" className={styles.notice}>
      <Info size={16} aria-hidden="true" />
      <span>{children ?? t('preview.notice')}</span>
    </p>
  );
}
