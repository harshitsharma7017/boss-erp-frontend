import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { STORIES_KEY } from '../../pages/member/feed/feedQueries';
import type { UploadJob } from './idb';
import { uploadQueue } from './uploadQueue';

/** Live list of queued uploads. Refreshes the feed or stories when a job finishes. */
export function useUploads(): readonly UploadJob[] {
  const qc = useQueryClient();
  useEffect(
    () =>
      uploadQueue.onCompleted((job) => {
        void qc.invalidateQueries({
          queryKey: job.kind === 'post' ? ['feed', 'list'] : STORIES_KEY,
        });
      }),
    [qc],
  );
  return useSyncExternalStore(uploadQueue.subscribe, uploadQueue.getSnapshot);
}

/** Starts the queue (loads saved jobs, listens for "online"). Mount once for signed-in members. */
export function useUploadQueueBoot(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    void uploadQueue.start();
    return () => uploadQueue.stop();
  }, [enabled]);
}
