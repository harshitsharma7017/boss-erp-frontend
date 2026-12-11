import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import styles from './Feed.module.css';

const TAG = /(#[\p{L}\p{M}\p{N}_]{2,30})(?![\p{L}\p{M}\p{N}_])/gu;
const LONG = 90;

/** Caption with #tags as filter links. Two lines, then "more". */
export function CaptionText({ caption }: { caption: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!caption) return null;
  const long = caption.length > LONG || caption.includes('\n');
  const parts = caption.split(TAG);
  return (
    <div className={styles.caption}>
      <p className={open ? styles.captionOpen : styles.captionClamp}>
        {parts.map((part, i) =>
          i % 2 === 1 && /\p{L}/u.test(part) ? (
            <Link
              key={i}
              className={styles.tagLink}
              to={`/member/feed?tag=${encodeURIComponent(part.slice(1).toLocaleLowerCase('en'))}`}
            >
              {part}
            </Link>
          ) : (
            part
          ),
        )}
      </p>
      {long && (
        <button
          type="button"
          className={styles.moreBtn}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? t('feed.less') : t('feed.more')}
        </button>
      )}
    </div>
  );
}
