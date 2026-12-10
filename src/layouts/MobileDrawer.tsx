import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { IconButton } from '../components/ui/Button';
import styles from './AppShell.module.css';

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Slide-over navigation drawer: scrim, focus trap, Escape closes, body scroll locked,
 * focus returns to the opener (the hamburger) when it closes.
 */
export function MobileDrawer({
  open,
  onClose,
  openerRef,
  children,
}: {
  open: boolean;
  onClose: () => void;
  openerRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = openerRef.current;
    document.body.classList.add('scroll-locked');
    panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      document.body.classList.remove('scroll-locked');
      opener?.focus();
    };
  }, [open, openerRef]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <div className={styles.scrim} onClick={onClose} aria-hidden="true" data-testid="scrim" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={t('shell.menu')}
        className={styles.drawer}
        onKeyDown={onKeyDown}
      >
        <div className={styles.drawerClose}>
          <IconButton icon={X} label={t('shell.closeMenu')} onClick={onClose} />
        </div>
        {children}
      </div>
    </>
  );
}
