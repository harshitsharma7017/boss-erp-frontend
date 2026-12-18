import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui/ui';
import { addMonths, formatMonth } from '../../lib/dates';
import { Field } from '../finance/FinanceFields';
import fin from '../finance/Finance.module.css';
import { useReportRange } from './reportRange';
import styles from './Reports.module.css';

const PICKER_MONTHS = 36;

/** From and To month pickers (the latest choice is the current month), with the range error in words. */
export function RangeCard({ invalid }: { invalid: boolean }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { from, to, current, setRange } = useReportRange();
  const options = Array.from({ length: PICKER_MONTHS }, (_, i) => addMonths(current, -i));
  // A range from the address may start before the picker's list; keep it selectable.
  const fromOptions = options.includes(from) ? options : [from, ...options];
  return (
    <Card className={fin.filters}>
      <fieldset className={styles.range}>
        <legend className="sr-only">{t('analytics.finance.range')}</legend>
        <div className={fin.twoCols}>
          <Field id="rep-from" label={t('analytics.finance.from')}>
            <select
              id="rep-from"
              className={fin.input}
              value={from}
              onChange={(e) => setRange({ from: e.target.value })}
            >
              {fromOptions.map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m, lang)}
                </option>
              ))}
            </select>
          </Field>
          <Field id="rep-to" label={t('analytics.finance.to')}>
            <select
              id="rep-to"
              className={fin.input}
              value={to}
              onChange={(e) => setRange({ to: e.target.value })}
            >
              {options.map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m, lang)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </fieldset>
      {invalid && (
        <p role="alert" className={fin.error}>
          {t('analytics.finance.rangeInvalid')}
        </p>
      )}
    </Card>
  );
}
