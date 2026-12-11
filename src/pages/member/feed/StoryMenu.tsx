import { useState } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PublicUser } from '@contract';
import { ReportBlockSheet } from '../../../components/ReportBlockSheet';
import { Sheet } from '../../../components/Sheet';
import { Button, IconButton } from '../../../components/ui/ui';
import { feedErrorMessage } from './feedLabels';
import { useAfterReport, useBlockAuthor } from './feedQueries';
import styles from './Feed.module.css';

type Step = 'closed' | 'menu' | 'block';

/**
 * Overflow of another member's story: Report story, Block. Staff and challenge stories get nothing.
 * `onOpenChange` lets the viewer pause its timer while a sheet is up; `onGone` closes the viewer
 * once the story was reported or the author blocked.
 */
export function StoryMenu({
  storyId,
  author,
  onOpenChange,
  onGone,
}: {
  storyId: string;
  author: PublicUser;
  onOpenChange: (open: boolean) => void;
  onGone: () => void;
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('closed');
  const [reporting, setReporting] = useState(false);
  const block = useBlockAuthor();
  const afterReport = useAfterReport();
  const name = author.firstName;
  const set = (s: Step, r = false) => {
    setStep(s);
    setReporting(r);
    onOpenChange(s !== 'closed' || r);
  };
  return (
    <>
      <IconButton
        icon={EllipsisVertical}
        label={t('feed.stories.menu')}
        onClick={() => set('menu')}
      />
      <Sheet
        open={step !== 'closed'}
        onClose={() => step !== 'closed' && set('closed')}
        title={step === 'block' ? t('feed.confirmBlock.title', { name }) : t('feed.stories.menu')}
      >
        <div className={styles.sheetBody}>
          {step === 'menu' && (
            <>
              <Button onClick={() => set('closed', true)}>{t('feed.stories.report')}</Button>
              <Button onClick={() => set('block')}>{t('feed.menu.block', { name })}</Button>
              <Button onClick={() => set('closed')}>{t('common.cancel')}</Button>
            </>
          )}
          {step === 'block' && (
            <>
              <p>{t('feed.confirmBlock.body')}</p>
              <Button
                variant="danger"
                disabled={block.isPending}
                onClick={() => block.mutate(author.id, { onSuccess: onGone })}
              >
                {t('feed.confirmBlock.confirm')}
              </Button>
              <Button onClick={() => set('closed')}>{t('common.cancel')}</Button>
            </>
          )}
          {block.error && (
            <p role="alert" className={styles.error}>
              {feedErrorMessage(t, block.error)}
            </p>
          )}
        </div>
      </Sheet>
      <ReportBlockSheet
        open={reporting}
        onClose={() => set('closed')}
        target={{ type: 'story', id: storyId, author }}
        context="feed"
        onDone={() => {
          afterReport('story', storyId);
          onGone();
        }}
      />
    </>
  );
}
