import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { RosterWeek } from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/Button';
import { formatDay, todayIst } from '../../lib/dates';
import type { PickerTarget } from '../roster/ShiftPickerSheet';
import styles from './Overview.module.css';

function Form({
  week,
  onClose,
  onContinue,
}: {
  week: RosterWeek;
  onClose: () => void;
  onContinue: (t: PickerTarget) => void;
}) {
  const { t, i18n } = useTranslation();
  const trainers = week.trainers.filter((x) => x.active);
  const today = todayIst();
  const [trainerId, setTrainerId] = useState(trainers[0]?.trainerId ?? '');
  const [date, setDate] = useState(week.dates.includes(today) ? today : week.dates[0]!);

  function submit(e: FormEvent) {
    e.preventDefault();
    const trainer = trainers.find((x) => x.trainerId === trainerId);
    if (!trainer) return;
    onContinue({
      trainerId,
      trainerName: trainer.firstName,
      date,
      entry: week.entries.find((x) => x.trainerId === trainerId && x.date === date),
    });
  }

  return (
    <form onSubmit={submit} className={styles.assignForm}>
      <label className={styles.field}>
        <span>{t('roster.trainer')}</span>
        <select value={trainerId} onChange={(e) => setTrainerId(e.target.value)}>
          {trainers.map((x) => (
            <option key={x.trainerId} value={x.trainerId}>
              {x.firstName}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        <span>{t('attendance.date')}</span>
        <select value={date} onChange={(e) => setDate(e.target.value)}>
          {week.dates.map((d) => (
            <option key={d} value={d}>
              {formatDay(d, i18n.language, 'long')}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.sheetActions}>
        <Button type="submit" variant="primary" disabled={!trainerId}>
          {t('overview.assign.continue')}
        </Button>
        <Button onClick={onClose}>{t('roster.picker.cancel')}</Button>
      </div>
    </form>
  );
}

/** Step one of "Assign shift": choose trainer and day, then the existing shift picker opens. */
export function AssignShiftSheet(props: {
  open: boolean;
  week: RosterWeek;
  onClose: () => void;
  onContinue: (t: PickerTarget) => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={props.open} onClose={props.onClose} title={t('overview.assignShift')}>
      <Form week={props.week} onClose={props.onClose} onContinue={props.onContinue} />
    </Sheet>
  );
}
