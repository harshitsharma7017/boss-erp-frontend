import { useTranslation } from 'react-i18next';
import type { RosterFlag, RosterWeek } from '@contract';
import { Card, CardHeader } from '../../components/ui/Card';
import { FlagIcon } from './FlagIcon';
import { useFlagText } from './flagText';
import styles from './Roster.module.css';

function targetId(flag: RosterFlag, week: RosterWeek): string {
  switch (flag.type) {
    case 'SHORT_COVER':
      return `cover-${flag.date}-${flag.block}`;
    case 'GAP':
      return `cell-${flag.trainerId}-${flag.date}`;
    default:
      return `cell-${flag.trainerId}-${week.dates[0]}`;
  }
}

/** A4: every flag the API returned, each one jumping to and focusing the cell it is about. */
export function FlagsPanel({ week }: { week: RosterWeek }) {
  const { t } = useTranslation();
  const text = useFlagText((id) => week.trainers.find((x) => x.trainerId === id)?.firstName ?? '');

  function jump(flag: RosterFlag) {
    const el = document.getElementById(targetId(flag, week));
    if (!el) return;
    el.scrollIntoView?.({ block: 'center', inline: 'center' });
    el.focus();
  }

  return (
    <Card aria-labelledby="flags-title">
      <CardHeader headingId="flags-title" title={t('roster.flags.title')} />
      {week.flags.length === 0 ? (
        <p className={styles.note}>{t('roster.flags.none')}</p>
      ) : (
        <ul className={styles.flagList}>
          {week.flags.map((flag, i) => (
            <li key={i}>
              <button type="button" className={styles.flagButton} onClick={() => jump(flag)}>
                <FlagIcon type={flag.type} /> {text(flag)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
