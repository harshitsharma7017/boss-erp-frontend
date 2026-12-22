import { useTranslation } from 'react-i18next';
import type { CallRow } from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { useTranscript } from './aiCallQueries';
import styles from './AiCalls.module.css';

/** The words of one call, fetched when opened. The assistant says it is an AI and that the call is recorded. */
export function TranscriptSheet({ call, onClose }: { call: CallRow; onClose: () => void }) {
  const { t } = useTranslation('preview');
  const query = useTranscript(call.id);
  const lines = query.data?.lines;
  return (
    <Sheet open onClose={onClose} title={t('aiCalls.transcript.title')} focusTitle tall>
      <p className={styles.sub}>{t('aiCalls.transcript.note')}</p>
      {query.isError && <p role="alert">{t('common.loadError')}</p>}
      {query.isPending && <p className={styles.sub}>{t('common.loading')}</p>}
      {lines && lines.length === 0 && <p className={styles.sub}>{t('aiCalls.transcript.empty')}</p>}
      {lines && lines.length > 0 && (
        <ol className={styles.transcript}>
          {lines.map((l, i) => (
            <li key={i} className={styles.line}>
              <span className={styles.speaker}>{t(`aiCalls.transcript.${l.from}`)}</span>
              <span lang={call.language ?? undefined}>{l.text}</span>
            </li>
          ))}
        </ol>
      )}
      <Button variant="primary" onClick={onClose}>
        {t('aiCalls.transcript.close')}
      </Button>
    </Sheet>
  );
}
