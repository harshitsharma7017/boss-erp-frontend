import { useRef, useState } from 'react';
import { Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Menu, Zap } from 'lucide-react';
import { IconButton } from '../components/ui/Button';
import { useMediaQuery } from '../lib/useMediaQuery';
import { MobileDrawer } from './MobileDrawer';
import { SidebarContent } from './SidebarContent';
import styles from './AppShell.module.css';

/**
 * One shell for every role: a persistent 240 px sidebar from 1200 px up, otherwise a compact top
 * bar with a hamburger that opens a slide-over drawer. Pages bring their own PageHeader.
 */
export function AppShell() {
  const { t } = useTranslation();
  const desktop = useMediaQuery('(min-width: 1200px)');
  const [open, setOpen] = useState(false);
  const hamburger = useRef<HTMLButtonElement>(null);
  const drawerOpen = open && !desktop;

  return (
    <div className={styles.shell}>
      {desktop ? (
        <aside className={styles.sidebar}>
          <SidebarContent />
        </aside>
      ) : (
        <>
          <header className={styles.topBar} inert={drawerOpen}>
            <IconButton
              ref={hamburger}
              icon={Menu}
              label={t('shell.openMenu')}
              aria-expanded={drawerOpen}
              onClick={() => setOpen(true)}
            />
            <span className={styles.logo}>
              <Zap size={16} aria-hidden="true" />
            </span>
            <span className={styles.brandName}>{t('app.name')}</span>
          </header>
          <MobileDrawer open={drawerOpen} onClose={() => setOpen(false)} openerRef={hamburger}>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </MobileDrawer>
        </>
      )}
      <main className={styles.main} inert={drawerOpen}>
        <Outlet />
      </main>
    </div>
  );
}
