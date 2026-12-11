import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContentStatus } from '@contract';
import { Button } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import { ConfirmSheet } from './ConfirmSheet';
import { useModerate, type ModerationKind } from './communityQueries';
import styles from './Community.module.css';

/** Hide, Unhide and Delete (with confirmation) for one post, story or comment. */
export function ModerationActions({
  kind,
  id,
  status,
  name,
}: {
  kind: ModerationKind;
  id: string;
  status: ContentStatus;
  /** The author's first name, so each button has a distinct accessible name. */
  name: string;
}) {
  const { t } = useTranslation();
  const moderate = useModerate(kind);
  const [confirming, setConfirming] = useState(false);
  const canAct = status === 'published' || status === 'hidden';
  const code = moderate.error instanceof ApiError ? moderate.error.code : undefined;
  const error = moderate.isError
    ? t([`community.errors.${code}`, 'community.errors.generic'])
    : null;
  if (!canAct) return null;
  const hide = status === 'published';
  return (
    <>
      <Button
        size="sm"
        disabled={moderate.isPending}
        aria-label={t(hide ? 'community.hideFor' : 'community.unhideFor', { name })}
        onClick={() => moderate.mutate({ id, op: hide ? 'hide' : 'unhide' })}
      >
        {t(hide ? 'community.hide' : 'community.unhide')}
      </Button>
      <Button
        size="sm"
        variant="danger"
        aria-label={t('community.deleteFor', { name })}
        onClick={() => {
          moderate.reset();
          setConfirming(true);
        }}
      >
        {t('community.delete')}
      </Button>
      {error && !confirming && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <ConfirmSheet
        open={confirming}
        title={t('community.confirmDelete.title')}
        body={t('community.confirmDelete.body')}
        confirmLabel={t('community.confirmDelete.confirm')}
        danger
        pending={moderate.isPending}
        error={error}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          moderate.mutate({ id, op: 'delete' }, { onSuccess: () => setConfirming(false) })
        }
      />
    </>
  );
}
