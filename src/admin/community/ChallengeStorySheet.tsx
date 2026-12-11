import { useTranslation } from 'react-i18next';
import { STORY_CAPTION_MAX } from '@contract';
import { Sheet } from '../../components/Sheet';
import { StaffPublishForm } from './StaffPublishForm';
import { useCreateChallengeStory } from './communityQueries';

/** New challenge story: pinned first for 24 hours, replacing the current challenge. */
export function ChallengeStorySheet({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation();
  const create = useCreateChallengeStory();
  return (
    <Sheet open={open} onClose={onClose} title={t('community.composer.challengeTitle')} focusTitle>
      <StaffPublishForm
        kind="story"
        captionMax={STORY_CAPTION_MAX}
        hint={t('community.challengeHint')}
        publish={({ clientId, mediaId, caption }) =>
          create.mutateAsync({ clientId, mediaId, caption })
        }
        onPublished={() => {
          onDone(t('community.composer.done'));
          onClose();
        }}
        onCancel={onClose}
      />
    </Sheet>
  );
}
