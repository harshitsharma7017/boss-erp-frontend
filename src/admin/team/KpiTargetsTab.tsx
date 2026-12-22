import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../components/ui/ui';
import { addMonths } from '../../lib/dates';
import { parseRupees, rupeesText } from '../../lib/money';
import { Field } from '../../preview/ui/forms';
import { useOutcome } from '../../preview/ui/outcome';
import form from '../../preview/ui/Preview.module.css';
import { KPI_KEYS, type KpiKey, type KpiTargets } from '@contract';
import { MonthBar } from './MonthBar';
import { targetMonths } from './targetMonths';
import { useKpiTargets, usePutKpiTargets } from './teamQueries';
import styles from './Team.module.css';

type Inputs = Record<KpiKey, string>;

const asInputs = (targets: KpiTargets['targets']): Inputs =>
  Object.fromEntries(
    KPI_KEYS.map((k) => {
      const v = targets[k];
      return [k, v == null ? '' : k === 'revenue' ? rupeesText(v) : String(v)];
    }),
  ) as Inputs;

const PERCENT: KpiKey[] = ['renewal_rate', 'lead_conversion', 'collection_rate'];

/** The seven inputs for one month. Remounted per month (key), so each month starts from its own targets. */
function KpiForm({ month }: { month: string }) {
  const { t } = useTranslation('preview');
  const saved = useKpiTargets(month).data;
  const last = useKpiTargets(addMonths(month, -1)).data;
  const put = usePutKpiTargets();
  const [inputs, setInputs] = useState<Inputs>(() => asInputs(saved?.targets ?? {}));
  const [message, setMessage] = useState<string | null>(null);
  const outcome = useOutcome();
  const hasLast = Object.values(last?.targets ?? {}).some((v) => v != null);

  function save() {
    const targets: KpiTargets['targets'] = {};
    for (const k of KPI_KEYS) {
      const text = inputs[k].trim();
      const name = t(`team.kpi.names.${k}`);
      if (text === '') {
        targets[k] = null;
        continue;
      }
      const value =
        k === 'revenue' ? parseRupees(text) : /^\d{1,7}(\.\d)?$/.test(text) ? Number(text) : null;
      if (value === null) return setMessage(t('team.kpi.invalid', { name }));
      if (PERCENT.includes(k) && value > 100) return setMessage(t('team.kpi.percentMax', { name }));
      targets[k] = value;
    }
    setMessage(null);
    put.mutate({ month, targets }, outcome.report('saved'));
  }

  return (
    <Card>
      <form
        className={styles.kpiForm}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <p className={styles.note}>{t('team.kpi.intro')}</p>
        <div className={styles.kpiGrid}>
          {KPI_KEYS.map((k) => {
            const id = `kpi-${k}`;
            const unit =
              k === 'revenue'
                ? '₹'
                : PERCENT.includes(k)
                  ? '%'
                  : k === 'avg_daily_checkins'
                    ? t('team.kpi.perDay')
                    : null;
            return (
              <Field key={k} id={id} label={t(`team.kpi.names.${k}`)}>
                <div className={form.prefixRow}>
                  {k === 'revenue' && (
                    <span className={form.prefix} aria-hidden="true">
                      ₹
                    </span>
                  )}
                  <input
                    id={id}
                    className={`${form.input} ${form.num}`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={inputs[k]}
                    onChange={(e) => {
                      outcome.clear();
                      setInputs({ ...inputs, [k]: e.target.value });
                    }}
                  />
                  {unit && k !== 'revenue' && (
                    <span className={form.prefix} aria-hidden="true">
                      {unit}
                    </span>
                  )}
                </div>
              </Field>
            );
          })}
        </div>
        {message && (
          <p role="alert" className={form.error}>
            {message}
          </p>
        )}
        {outcome.view}
        <p className={styles.note}>{t('team.kpi.note')}</p>
        <div className={form.actions}>
          <Button
            disabled={!hasLast}
            title={hasLast ? undefined : t('team.kpi.copyNone')}
            onClick={() => {
              outcome.clear();
              setInputs(asInputs(last?.targets ?? {}));
            }}
          >
            {t('team.kpi.copy')}
          </Button>
          <Button type="submit" variant="primary">
            {t('team.kpi.save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Owner: the month's seven KPI targets. The form waits for the month's saved targets before it shows. */
export function KpiTargetsTab() {
  const { t } = useTranslation('preview');
  const { current, min, max } = targetMonths();
  const [month, setMonth] = useState(current);
  const saved = useKpiTargets(month);
  return (
    <>
      <MonthBar month={month} min={min} max={max} onChange={setMonth} />
      {saved.isPending && <p className={styles.note}>{t('common.loading')}</p>}
      {saved.isError && <p role="alert">{t('common.loadError')}</p>}
      {saved.isSuccess && <KpiForm key={month} month={month} />}
    </>
  );
}
