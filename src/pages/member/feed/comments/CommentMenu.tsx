import { useState } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Comment } from '@contract';
import { ReportBlockSheet } from '../../../../components/ReportBlockSheet';
import { Sheet } from '../../../../components/Sheet';
import { Button, IconButton } from '../../../../components/ui/ui';
import { feedErrorMessage } from '../feedLabels';
import { useAfterReport, useBlockAuthor } from '../feedQueries';
import { useDeleteComment } from './commentQueries';
import styles from '../Feed.module.css';

type Step = 'closed' | 'menu' | 'delete' | 'block';

/** Comment overflow: Delete when allowed; Block for another member. Staff comments offer nothing else. */
export function CommentMenu({ comment }: { comment: Comment }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('closed');
  const [reporting, setReporting] = useState(false);
  const afterReport = useAfterReport();
  const del = useDeleteComment(comment.postId);
  const block = useBlockAuthor();
  const name = comment.author.firstName;
  const canBlock = !comment.mine && comment.author.role === 'member';
  if (!comment.canDelete && !canBlock) return null; // staff comments have no menu
  const close = () => setStep('closed');
  const error = del.error ?? block.error;
  return (
    <>
      <IconButton
        icon={EllipsisVertical}
        label={t('comments.menu.open')}
        onClick={() => setStep('menu')}
      />
      <Sheet
        open={step !== 'closed'}
        onClose={close}
        title={
          step === 'delete'
            ? t('comments.confirmDelete.title')
            : step === 'block'
              ? t('feed.confirmBlock.title', { name })
              : t('comments.menu.open')
        }
      >
        <div className={styles.sheetBody}>
          {step === 'menu' && (
            <>
              {comment.canDelete && (
                <Button variant="danger" onClick={() => setStep('delete')}>
                  {t('comments.menu.delete')}
                </Button>
              )}
              {canBlock && (
                <Button
                  onClick={() => {
                    close();
                    setReporting(true);
                  }}
                >
                  {t('comments.menu.report')}
                </Button>
              )}
              {canBlock && (
                <Button onClick={() => setStep('block')}>
                  {t('comments.menu.block', { name })}
                </Button>
              )}
              <Button onClick={close}>{t('common.cancel')}</Button>
            </>
          )}
          {step === 'delete' && (
            <>
              <p>{t('comments.confirmDelete.body')}</p>
              <Button
                variant="danger"
                disabled={del.isPending}
                onClick={() => del.mutate(comment, { onSuccess: close })}
              >
                {t('comments.confirmDelete.confirm')}
              </Button>
              <Button onClick={close}>{t('common.cancel')}</Button>
            </>
          )}
          {step === 'block' && (
            <>
              <p>{t('feed.confirmBlock.body')}</p>
              <Button
                variant="danger"
                disabled={block.isPending}
                onClick={() => block.mutate(comment.author.id, { onSuccess: close })}
              >
                {t('feed.confirmBlock.confirm')}
              </Button>
              <Button onClick={close}>{t('common.cancel')}</Button>
            </>
          )}
          {error && (
            <p role="alert" className={styles.error}>
              {feedErrorMessage(t, error)}
            </p>
          )}
        </div>
      </Sheet>
      {canBlock && (
        <ReportBlockSheet
          open={reporting}
          onClose={() => setReporting(false)}
          target={{ type: 'comment', id: comment.id, author: comment.author }}
          context="feed"
          onDone={() => afterReport('comment', comment.id)}
        />
      )}
    </>
  );
}
