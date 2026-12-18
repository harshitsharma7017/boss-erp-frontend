import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './PreviewCode.module.css';

const SIZE = 25;
const PERIOD_MS = 30_000;

/** mulberry32: a small seeded generator, so one seed always draws the same pattern. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (text: string) =>
  [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/** The dark modules of a SIZE x SIZE grid as one SVG path. No finder squares and no timing row: no scanner can lock on. */
function codePath(seed: number): string {
  const next = rng(seed);
  let d = '';
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) if (next() < 0.48) d += `M${x} ${y}h1v1h-1z`;
  return d;
}

/**
 * A sample code for the entry-pass and staff-code previews. It is not a QR code and cannot be scanned.
 * The pattern changes every 30 s and the text says when, as plain text (not a live region, no ring).
 */
export function PreviewCode({ seed = 'boss', size = 220 }: { seed?: string; size?: number }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const window = Math.floor(now / PERIOD_MS);
  const left = Math.max(1, Math.ceil(PERIOD_MS / 1000 - (now % PERIOD_MS) / 1000));
  return (
    <figure className={styles.figure}>
      <div
        className={styles.code}
        style={{ width: size, height: size }}
        role="img"
        aria-label={t('preview.code.alt')}
        data-window={window}
      >
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" focusable="false">
          <path d={codePath(hash(`${seed}:${window}`))} />
        </svg>
        <span className={styles.overlay} aria-hidden="true">
          {t('preview.code.sample')}
        </span>
      </div>
      <figcaption className={styles.caption}>{t('preview.code.newIn', { n: left })}</figcaption>
    </figure>
  );
}
