import { useTranslation } from 'react-i18next';
import type { RosterFlag, RosterWeek } from '@contract';
import { Card } from '../../components/ui/ui';
import { FlagIcon } from './FlagIcon';
import { flagDate, useFlagText } from './flagText';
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
export function FlagsPanel({
  week,
  onBeforeJump,
}: {
  week: RosterWeek;
  /** Phones show one day at a time: select that day first. */
  onBeforeJump?: (date: string) => void;
}) {
  const { t } = useTranslation();
  const text = useFlagText((id) => week.trainers.find((x) => x.trainerId === id)?.firstName ?? '');

  function jump(flag: RosterFlag) {
    onBeforeJump?.(flagDate(flag, week));
    const focus = () => {
      const el = document.getElementById(targetId(flag, week));
      if (!el) return;
      el.scrollIntoView?.({ block: 'center', inline: 'center' });
      el.focus();
    };
    if (onBeforeJump) setTimeout(focus, 0);
    else focus();
  }

  return (
    <Card as="section" className={styles.flags} aria-labelledby="flags-title">
      <h2 id="flags-title">{t('roster.flags.title')}</h2>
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
