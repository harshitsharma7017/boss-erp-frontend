import { useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { useMediaQuery } from '../../lib/useMediaQuery';
import type { ShellContext } from '../../shell/AppShell';
import styles from './Page.module.css';

/**
 * Page frame: no header bar. The title is a visually hidden h1 (screen readers, tests). The page's
 * `actions` and, on sub-pages, a Back button live in the shell: the phone app bar's right slot, or a
 * slim toolbar at the top of the content from 1024 px. Each exists once in the DOM. Without a shell
 * (a page rendered on its own) they render as an inline toolbar. A page that has controls tells the
 * shell (`claim`), which otherwise shows the user's avatar at the right of the phone app bar.
 */
export function Page({
  title,
  actions,
  backTo,
  children,
}: {
  title: string;
  /** Icon-only on phones: use `compact` Buttons or LinkButtons so the label becomes the aria-label. */
  actions?: ReactNode;
  /** Sub-pages: the parent route. Back goes there, or one step back when that stays inside the app. */
  backTo?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const shell = useOutletContext<ShellContext | undefined>();
  const desktop = useMediaQuery('(min-width: 1024px)');

  const goBack = () => {
    // The first entry of the session has the key "default": nothing in the app before it.
    if (location.key !== 'default') void navigate(-1);
    else void navigate(backTo!);
  };
  const controls =
    backTo || actions ? (
      <div className={styles.controls}>
        {backTo && (
          <Link
            to={backTo}
            className={styles.back}
            aria-label={t('nav.back')}
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              goBack();
            }}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
        )}
        {actions}
      </div>
    ) : null;
  const hasControls = controls !== null;
  const claim = shell?.claimAppBar;
  // Pages with actions or Back own the app bar's right side: the shell then hides the profile avatar.
  useLayoutEffect(() => (hasControls ? claim?.() : undefined), [hasControls, claim]);
  const slot = shell ? (desktop ? shell.toolbarSlot : shell.appBarSlot) : null;

  return (
    <>
      <h1 className="sr-only">{title}</h1>
      {controls && !shell && <div className={styles.inline}>{controls}</div>}
      {controls && slot && createPortal(controls, slot)}
      <div className={styles.content}>{children}</div>
    </>
  );
}
