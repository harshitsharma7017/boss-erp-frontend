import { useTranslation } from 'react-i18next';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { useTranscript } from './aiCallQueries';
import styles from './AiCalls.module.css';

/** The words of one sample call, eight lines. The assistant says it is an AI and that the call is recorded. */
export function TranscriptSheet({ callId, onClose }: { callId: string; onClose: () => void }) {
  const { t } = useTranslation('preview');
  const lines = useTranscript(callId).data ?? [];
  return (
    <Sheet open onClose={onClose} title={t('aiCalls.transcript.title')} focusTitle tall>
      <p className={styles.sub}>{t('aiCalls.transcript.note')}</p>
      <ol className={styles.transcript}>
        {lines.map((l, i) => (
          <li key={i} className={styles.line}>
            <span className={styles.speaker}>{t(`aiCalls.transcript.${l.from}`)}</span>
            <span lang="en">{l.text}</span>
          </li>
        ))}
      </ol>
      <Button variant="primary" onClick={onClose}>
        {t('aiCalls.transcript.close')}
      </Button>
    </Sheet>
  );
}
