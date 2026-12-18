import { useTranslation } from 'react-i18next';
import { LogOut, ScanLine } from 'lucide-react';
import { LinkButton } from '../../components/ui/ui';
import { formatDate } from '../../lib/dates';
import { PreviewCode } from '../../preview/ui/PreviewCode';
import { PreviewActionButton } from '../../preview/ui/PreviewActionSheet';
import { SampleTag } from '../../preview/ui/SampleTag';
import { useSamplePass } from './staffCodeQueries';
import styles from './StaffCode.module.css';

/**
 * A look at the planned staff check-in screen: a rotating sample code and what a scan of a member pass will show.
 * Full screen like the desk kiosk. Nothing here scans, records or sends.
 */
export default function StaffCodePreviewPage() {
  const { t, i18n } = useTranslation('preview');
  const pass = useSamplePass().data;
  if (!pass) return null;
  return (
    <main className={styles.kiosk}>
      <img className={styles.logo} src="/logo.svg" alt="" width={48} height={48} />
      <p className={styles.brand}>BOSS Fitness</p>
      <h1 className={styles.title}>{t('staffCode.title')}</h1>
      <SampleTag />
      <PreviewCode seed="staff" size={220} />
      <p className={styles.hint}>{t('staffCode.hint')}</p>
      <section className={styles.panel} aria-labelledby="pass-panel-title">
        <h2 id="pass-panel-title" className={styles.panelTitle}>
          {t('staffCode.panel')}
        </h2>
        <p className={styles.who}>{pass.name}</p>
        <p className={styles.line}>{t('staffCode.sample.plan')}</p>
        <p className={styles.line}>
          {t('staffCode.sample.activeUntil', { date: formatDate(pass.activeUntil, i18n.language) })}
        </p>
        <div className={styles.buttons}>
          <PreviewActionButton variant="primary" what={t('staffCode.allowWhat')}>
            {t('staffCode.allow')}
          </PreviewActionButton>
          <PreviewActionButton icon={ScanLine} what={t('staffCode.scanWhat')}>
            {t('staffCode.scan')}
          </PreviewActionButton>
        </div>
      </section>
      <LinkButton to="/admin/attendance" icon={LogOut} size="sm" className={styles.exit}>
        {t('staffCode.exit')}
      </LinkButton>
    </main>
  );
}
