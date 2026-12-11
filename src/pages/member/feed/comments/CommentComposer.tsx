import { useEffect, useRef, type Ref } from 'react';
import { Send, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { COMMENT_MAX } from '@contract';
import { Button } from '../../../../components/ui/ui';
import type { ReplyTarget } from './CommentList';
import styles from './Comments.module.css';

const COUNTER_FROM = 400;

/** Fixed at the bottom of the sheet. Grows to 4 lines; Send is 44 px. */
export function CommentComposer({
  value,
  onChange,
  onSend,
  replyTo,
  onCancelReply,
  error,
  offline,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  replyTo: ReplyTarget | null;
  onCancelReply: () => void;
  error: string | null;
  offline: boolean;
  inputRef: Ref<HTMLTextAreaElement>;
}) {
  const { t } = useTranslation();
  const form = useRef<HTMLFormElement | null>(null);
  useEffect(() => {
    const el = form.current?.querySelector('textarea');
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  const blank = value.trim().length === 0;
  return (
    <form
      ref={form}
      className={styles.composer}
      onSubmit={(e) => {
        e.preventDefault();
        if (!blank && !offline) onSend();
      }}
    >
      {replyTo && (
        <span className={styles.chip}>
          {t('comments.replyingTo', { name: replyTo.name })}
          <button
            type="button"
            className={styles.link}
            aria-label={t('comments.cancelReply')}
            onClick={onCancelReply}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </span>
      )}
      <div className={styles.composeRow}>
        <textarea
          ref={inputRef}
          className={styles.input}
          rows={1}
          maxLength={COMMENT_MAX}
          aria-label={t('comments.composerLabel')}
          placeholder={t('comments.placeholder')}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <Button
          type="submit"
          variant="primary"
          icon={Send}
          className={styles.send}
          disabled={blank || offline}
        >
          {t('comments.send')}
        </Button>
      </div>
      {value.length >= COUNTER_FROM && (
        <span className={styles.counter}>
          {t('comments.counter', { count: value.length, max: COMMENT_MAX })}
        </span>
      )}
      {offline && <p className={styles.status}>{t('comments.offline')}</p>}
      {error && (
        <p role="alert" className={`${styles.status} ${styles.failed}`}>
          {error}
        </p>
      )}
    </form>
  );
}
