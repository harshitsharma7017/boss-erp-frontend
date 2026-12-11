import { useTranslation } from 'react-i18next';
import { POST_CAPTION_MAX } from '@contract';
import { Sheet } from '../../components/Sheet';
import { StaffPublishForm } from './StaffPublishForm';
import { useCreateStaffPost } from './communityQueries';

/** New staff post: one photo, a caption and a channel. Published as the signed-in owner or admin. */
export function StaffComposer({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation();
  const create = useCreateStaffPost();
  return (
    <Sheet open={open} onClose={onClose} title={t('community.composer.title')} focusTitle>
      <StaffPublishForm
        kind="post"
        captionMax={POST_CAPTION_MAX}
        withChannel
        publish={(a) => create.mutateAsync(a)}
        onPublished={() => {
          onDone(t('community.composer.done'));
          onClose();
        }}
        onCancel={onClose}
      />
    </Sheet>
  );
}
