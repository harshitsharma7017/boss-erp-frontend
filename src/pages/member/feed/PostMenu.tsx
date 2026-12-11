import { useState } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Post } from '@contract';
import { ReportBlockSheet } from '../../../components/ReportBlockSheet';
import { Sheet } from '../../../components/Sheet';
import { Button, IconButton } from '../../../components/ui/ui';
import { feedErrorMessage } from './feedLabels';
import { useAfterReport, useBlockAuthor, useDeletePost } from './feedQueries';
import styles from './Feed.module.css';

type Step = 'closed' | 'menu' | 'delete' | 'block';

/** Overflow menu: delete my post, or block a member. Staff posts have no menu. */
export function PostMenu({ post, onDeleted }: { post: Post; onDeleted?: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('closed');
  const [reporting, setReporting] = useState(false);
  const afterReport = useAfterReport();
  const del = useDeletePost();
  const block = useBlockAuthor();
  const name = post.author.firstName;
  if (!post.mine && post.author.role !== 'member') return null;
  const close = () => setStep('closed');
  const error = del.error ?? block.error;
  return (
    <>
      <IconButton
        icon={EllipsisVertical}
        label={t('feed.menu.open')}
        onClick={() => setStep('menu')}
      />
      <Sheet
        open={step !== 'closed'}
        onClose={close}
        title={
          step === 'delete'
            ? t('feed.confirmDelete.title')
            : step === 'block'
              ? t('feed.confirmBlock.title', { name })
              : t('feed.menu.open')
        }
      >
        <div className={styles.sheetBody}>
          {step === 'menu' && (
            <>
              {!post.mine && (
                <Button
                  onClick={() => {
                    close();
                    setReporting(true);
                  }}
                >
                  {t('feed.menu.report')}
                </Button>
              )}
              <Button
                variant={post.mine ? 'danger' : 'secondary'}
                onClick={() => setStep(post.mine ? 'delete' : 'block')}
              >
                {post.mine ? t('feed.menu.delete') : t('feed.menu.block', { name })}
              </Button>
              <Button onClick={close}>{t('common.cancel')}</Button>
            </>
          )}
          {step === 'delete' && (
            <>
              <p>{t('feed.confirmDelete.body')}</p>
              <Button
                variant="danger"
                disabled={del.isPending}
                onClick={() =>
                  del.mutate(post.id, {
                    onSuccess: () => {
                      close();
                      onDeleted?.();
                    },
                  })
                }
              >
                {t('feed.confirmDelete.confirm')}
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
                onClick={() => block.mutate(post.author.id, { onSuccess: close })}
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
      {!post.mine && (
        <ReportBlockSheet
          open={reporting}
          onClose={() => setReporting(false)}
          target={{ type: 'post', id: post.id, author: post.author }}
          context="feed"
          onDone={() => {
            afterReport('post', post.id);
            onDeleted?.();
          }}
        />
      )}
    </>
  );
}
