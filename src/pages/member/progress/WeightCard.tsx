import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card } from '../../../components/ui/ui';
import { LineChart } from '../../../components/charts/LineChart';
import { formatDate } from '../../../lib/dates';
import { StatusNote } from '../../../preview/ui/forms';
import type { Progress } from '../../../preview/types/progress';
import { MeasurementSheet } from './MeasurementSheet';
import { useAddMeasurement, useDeleteMeasurement } from './progressQueries';
import styles from './Progress.module.css';

const short = (date: string, lang: string) =>
  new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${date}T00:00:00Z`));

/** The weight line with its table, the latest figure, the change since the first weight and the entries. */
export function WeightCard({ progress }: { progress: Progress }) {
  const { t, i18n } = useTranslation('preview');
  const lang = i18n.language;
  const nf = new Intl.NumberFormat(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const add = useAddMeasurement();
  const remove = useDeleteMeasurement();
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const rows = progress.measurements;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const change = progress.weightChangeKg;
  const recent = [...rows].reverse().slice(0, 5);

  return (
    <Card as="section" className={styles.section} aria-labelledby="weight-title">
      <div className={styles.head}>
        <h2 id="weight-title" className={styles.h2}>
          {t('progress.weight.title')}
        </h2>
        <Button icon={Plus} onClick={() => setAdding(true)}>
          {t('progress.weight.add')}
        </Button>
      </div>
      {note && <StatusNote>{note}</StatusNote>}
      {last && first ? (
        <>
          <p className={styles.big}>
            {t('progress.weight.latest', {
              kg: nf.format(last.weightKg),
              date: formatDate(last.date, lang),
            })}
          </p>
          {change !== null && (
            <p className={styles.sub}>
              {change < 0
                ? t('progress.weight.down', { kg: nf.format(Math.abs(change)) })
                : change > 0
                  ? t('progress.weight.up', { kg: nf.format(change) })
                  : t('progress.weight.same')}
            </p>
          )}
          <LineChart
            label={t('progress.weight.chartLabel', {
              first: nf.format(first.weightKg),
              from: short(first.date, lang),
              last: nf.format(last.weightKg),
              to: short(last.date, lang),
            })}
            points={rows.map((m) => ({
              key: m.id,
              label: short(m.date, lang),
              title: formatDate(m.date, lang),
              value: m.weightKg,
            }))}
            valueHeader={t('progress.weight.valueHeader')}
            firstHeader={t('progress.weight.dateHeader')}
            formatValue={(v) => `${nf.format(v)} kg`}
          />
        </>
      ) : (
        <p className={styles.sub}>{t('progress.weight.empty')}</p>
      )}
      {recent.length > 0 && (
        <>
          <h3 className={styles.sub}>{t('progress.weight.recent')}</h3>
          <ul className={styles.list}>
            {recent.map((m) => (
              <li key={m.id} className={styles.measure}>
                <span className={styles.measureMain}>
                  <span className={styles.measureWeight}>
                    {nf.format(m.weightKg)} kg · {formatDate(m.date, lang)}
                  </span>
                  <span className={styles.meta}>
                    {[
                      m.bodyFatPct !== null &&
                        t('progress.weight.bodyFat', { n: nf.format(m.bodyFatPct) }),
                      m.waistCm !== null && t('progress.weight.waist', { n: nf.format(m.waistCm) }),
                      m.recordedByRole === 'staff' && t('progress.weight.byStaff'),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {m.recordedByRole === 'member' && (
                  <Button
                    size="sm"
                    aria-label={t('progress.weight.deleteLabel', {
                      date: formatDate(m.date, lang),
                    })}
                    onClick={() => {
                      remove.mutate(m.id);
                      setNote(t('common.removedNotSaved'));
                    }}
                  >
                    {t('progress.weight.delete')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {adding && (
        <MeasurementSheet
          onClose={() => setAdding(false)}
          onSave={(input) => {
            add.mutate(input);
            setNote(`${t('common.addedNotSaved')}. ${t('progress.weight.addNote')}`);
            setAdding(false);
          }}
        />
      )}
    </Card>
  );
}
