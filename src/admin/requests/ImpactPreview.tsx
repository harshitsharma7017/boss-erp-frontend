import { useTranslation } from 'react-i18next';
import type { RequestImpact } from '@contract';
import { ShiftLabel } from '../../components/ShiftLabel';
import { formatHours } from '../../lib/dates';
import { FlagIcon } from '../roster/FlagIcon';
import { useFlagText } from '../roster/flagText';
import styles from './Requests.module.css';

/** Before and after of a request: shifts and weekly hours per trainer, cover for the day, flag changes. */
export function ImpactPreview({ impact }: { impact: RequestImpact }) {
  const { t } = useTranslation();
  const nameOf = (id: string) => impact.hours.find((h) => h.trainerId === id)?.firstName ?? '';
  const flagText = useFlagText(nameOf);

  if (impact.changes.length === 0) return <p>{t('requests.impact.noChange')}</p>;
  return (
    <section className={styles.impact} aria-label={t('requests.impact.title')}>
      <h3>{t('requests.impact.title')}</h3>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{t('attendance.trainer')}</th>
            <th scope="col">{t('requests.impact.before')}</th>
            <th scope="col">{t('requests.impact.after')}</th>
            <th scope="col">{t('requests.impact.hours')}</th>
          </tr>
        </thead>
        <tbody>
          {impact.changes.map((c) => {
            const hours = impact.hours.find((h) => h.trainerId === c.trainerId);
            return (
              <tr key={c.trainerId}>
                <th scope="row">{c.firstName}</th>
                <td>
                  <ShiftLabel code={c.before?.shiftCode ?? null} segments={c.before?.segments} />
                </td>
                <td>
                  <ShiftLabel code={c.after?.shiftCode ?? null} segments={c.after?.segments} />
                </td>
                <td>
                  {hours &&
                    `${t('roster.hoursValue', { hours: formatHours(hours.before) })} → ${t('roster.hoursValue', { hours: formatHours(hours.after) })}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h4>{t('requests.impact.cover')}</h4>
      <ul className={styles.plain}>
        {impact.cover.map((c) => (
          <li key={c.block} className={c.shortAfter ? styles.danger : undefined}>
            {t(`requests.impact.block.${c.block}`)}:{' '}
            {t('requests.impact.floor', {
              before: c.onFloorBefore,
              after: c.onFloorAfter,
              required: c.required,
            })}
            {c.shortAfter && <strong> {t('roster.cover.short')}</strong>}
          </li>
        ))}
      </ul>
      {impact.flagsAdded.length > 0 && (
        <>
          <h4>{t('requests.impact.flagsAdded')}</h4>
          <ul className={styles.chips}>
            {impact.flagsAdded.map((f, i) => (
              <li key={i} className={styles.chipAdded}>
                <FlagIcon type={f.type} /> {flagText(f)}
              </li>
            ))}
          </ul>
        </>
      )}
      {impact.flagsRemoved.length > 0 && (
        <>
          <h4>{t('requests.impact.flagsRemoved')}</h4>
          <ul className={styles.chips}>
            {impact.flagsRemoved.map((f, i) => (
              <li key={i} className={styles.chipRemoved}>
                {flagText(f)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
