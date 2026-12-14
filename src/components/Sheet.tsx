import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import styles from './Sheet.module.css';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Tall layout for long scrolling content: about 85% high on phones, a side panel from 1024 px. */
  tall?: boolean;
  /** Full-height drawer sliding in from the inline-start edge (the phone menu); the title is read, not shown. */
  side?: boolean;
  /** Move focus to the heading on open (instead of the first control). */
  focusTitle?: boolean;
}

/** A press on ::backdrop targets the dialog itself, and so does its padding: the box tells them apart. */
function onBackdrop(e: MouseEvent<HTMLDialogElement>) {
  if (e.target !== e.currentTarget) return false;
  const r = e.currentTarget.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

/** Native <dialog>: Escape or a click outside closes it, and focus returns to whatever opened it. */
export function Sheet({ open, onClose, title, children, tall, side, focusTitle }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // Where the press began: dragging a text selection out of an input must not close the sheet.
  const pressedBackdrop = useRef(false);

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
      className={
        side
          ? `${styles.sheet} ${styles.side}`
          : tall
            ? `${styles.sheet} ${styles.tall}`
            : styles.sheet
      }
      aria-label={title}
      // React bubbles `close` up the component tree: ignore the one from a sheet nested in this one.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      onPointerDown={(e) => (pressedBackdrop.current = onBackdrop(e))}
      onClick={(e) => pressedBackdrop.current && onBackdrop(e) && e.currentTarget.close()}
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
