import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type RosterEntryCode,
  type RosterEntryDto,
  type Segment,
  type UpsertRosterEntryRequest,
} from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { TIME_OPTIONS, formatDay } from '../../lib/dates';
import { useShiftTypes } from '../shift-settings/shiftSettingsQueries';
import styles from './Roster.module.css';

export interface PickerTarget {
  trainerId: string;
  trainerName: string;
  date: string;
  entry: RosterEntryDto | undefined;
}

interface Props {
  target: PickerTarget | null;
  onClose: () => void;
  onSave: (body: UpsertRosterEntryRequest) => void;
  onClear: (target: PickerTarget) => void;
}

const DEFAULT_SEGMENT: Segment = { start: '06:00', end: '12:00' };

function TimeSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className={styles.timeField}>
      <span>{label}</span>
      <select className={styles.input} value={value} onChange={(e) => onChange(e.target.value)}>
        {TIME_OPTIONS.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function PickerForm({ target, onClose, onSave, onClear }: Props & { target: PickerTarget }) {
  const { t } = useTranslation();
  const { entry } = target;
  const types = useShiftTypes();
  // Active types (built-in first, then the owner's own), then free-form Custom.
  const codes = [
    ...(types.data?.shiftTypes.map((s) => s.code) ?? ['MORNING', 'EVENING', 'SPLIT', 'OFF']),
    'CUSTOM',
  ];
  const nameOf = (c: string) =>
    types.data?.shiftTypes.find((s) => s.code === c)?.name ?? t(`shift.${c}`);
  const [code, setCode] = useState<RosterEntryCode>(entry?.shiftCode ?? 'MORNING');
  const [segments, setSegments] = useState<Segment[]>(
    entry?.shiftCode === 'CUSTOM' && entry.segments.length ? entry.segments : [DEFAULT_SEGMENT],
  );
  const [note, setNote] = useState(entry?.note ?? '');

  const setSegment = (i: number, patch: Partial<Segment>) =>
    setSegments((list) => list.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave({
      trainerId: target.trainerId,
      date: target.date,
      shiftCode: code,
      ...(code === 'CUSTOM' ? { segments } : {}),
      note: note.trim() || null,
    });
  }

  return (
    <form onSubmit={submit} className={styles.picker}>
      <fieldset className={styles.options}>
        <legend className={styles.srOnly}>{t('roster.title')}</legend>
        {codes.map((c) => (
          <label key={c} className={styles.option}>
            <input
              type="radio"
              name="shiftCode"
              value={c}
              checked={code === c}
              onChange={() => setCode(c)}
            />
            {c === 'CUSTOM' ? t('roster.picker.custom') : nameOf(c)}
          </label>
        ))}
      </fieldset>

      {code === 'CUSTOM' &&
        segments.map((seg, i) => (
          <div
            key={i}
            className={styles.segment}
            role="group"
            aria-label={t('roster.picker.segment', { n: i + 1 })}
          >
            <TimeSelect
              label={`${t('roster.picker.start')} ${i + 1}`}
              value={seg.start}
              onChange={(v) => setSegment(i, { start: v })}
            />
            <TimeSelect
              label={`${t('roster.picker.end')} ${i + 1}`}
              value={seg.end}
              onChange={(v) => setSegment(i, { end: v })}
            />
          </div>
        ))}
      {code === 'CUSTOM' &&
        (segments.length < 2 ? (
          <Button onClick={() => setSegments((l) => [...l, { start: '17:00', end: '21:00' }])}>
            {t('roster.picker.addSegment')}
          </Button>
        ) : (
          <Button onClick={() => setSegments((l) => l.slice(0, 1))}>
            {t('roster.picker.removeSegment')}
          </Button>
        ))}

      <label className={styles.noteField}>
        <span>{t('roster.picker.note')}</span>
        <textarea
          className={styles.input}
          maxLength={140}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>

      <div className={styles.actions}>
        <Button type="submit" variant="primary">
          {t('roster.picker.save')}
        </Button>
        {entry && <Button onClick={() => onClear(target)}>{t('roster.picker.clear')}</Button>}
        <Button onClick={onClose}>{t('roster.picker.cancel')}</Button>
      </div>
    </form>
  );
}

/** A3: pick a shift for one trainer and day. The form resets each time the sheet opens. */
export function ShiftPickerSheet(props: Props) {
  const { t, i18n } = useTranslation();
  const { target } = props;
  return (
    <Sheet
      open={!!target}
      onClose={props.onClose}
      title={
        target
          ? t('roster.picker.title', {
              name: target.trainerName,
              day: formatDay(target.date, i18n.language, 'long'),
            })
          : ''
      }
    >
      {target && (
        <PickerForm key={`${target.trainerId}:${target.date}`} {...props} target={target} />
      )}
    </Sheet>
  );
}
