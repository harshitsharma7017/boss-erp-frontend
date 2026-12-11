import { useEffect, useRef, type ReactNode } from 'react';
import styles from './Sheet.module.css';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Tall layout for long scrolling content: about 85% high on phones, a side panel from 1024 px. */
  tall?: boolean;
  /** Move focus to the heading on open (instead of the first control). */
  focusTitle?: boolean;
}

/** Native <dialog>: Escape closes it, and focus returns to whatever opened it. */
export function Sheet({ open, onClose, title, children, tall, focusTitle }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (open && focusTitle) heading.current?.focus();
  }, [open, focusTitle]);

  useEffect(() => {
    if (open) return;
    opener.current?.focus();
    opener.current = null;
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={tall ? `${styles.sheet} ${styles.tall}` : styles.sheet}
      aria-label={title}
      onClose={onClose}
    >
      {open && (
        <>
          <h2 ref={heading} tabIndex={-1} className={styles.title}>
            {title}
          </h2>
          {children}
        </>
      )}
    </dialog>
  );
}
