import { useTranslation } from 'react-i18next';
import type { RosterFlag, RosterWeek } from '@contract';
import { formatDay, formatHours } from '../../lib/dates';
import { FlagIcon } from './FlagIcon';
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
  const { t, i18n } = useTranslation();
  const name = (id: string) => week.trainers.find((x) => x.trainerId === id)?.firstName ?? '';
  const day = (d: string) => formatDay(d, i18n.language);

  function text(flag: RosterFlag): string {
    switch (flag.type) {
      case 'SHORT_COVER':
        return t('roster.flags.SHORT_COVER', {
          day: day(flag.date),
          block: t(`roster.cover.${flag.block}`),
          required: flag.required,
          onFloor: flag.onFloor,
        });
      case 'OVER_48':
        return t('roster.flags.OVER_48', {
          name: name(flag.trainerId),
          hours: formatHours(flag.minutes),
        });
      case 'NO_WEEKLY_OFF':
        return t('roster.flags.NO_WEEKLY_OFF', { name: name(flag.trainerId) });
      case 'GAP':
        return t('roster.flags.GAP', { name: name(flag.trainerId), day: day(flag.date) });
    }
  }

  function jump(flag: RosterFlag) {
    const el = document.getElementById(targetId(flag, week));
    if (!el) return;
    el.scrollIntoView?.({ block: 'center', inline: 'center' });
    el.focus();
  }

  return (
    <section className={styles.flags} aria-labelledby="flags-title">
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
    </section>
  );
}
