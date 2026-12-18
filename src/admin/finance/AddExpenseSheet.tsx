import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CAMPAIGN_MAX,
  EXPENSE_CATEGORIES,
  MARKETING_CHANNELS,
  NOTE_MAX,
  type ExpenseCategory,
  type ExpenseRow,
  type MarketingChannel,
} from '@contract';
import { todayIst } from '../../lib/dates';
import { parseRupees } from '../../lib/money';
import { Field, MoneyField } from './FinanceFields';
import { FormSheet } from './FormSheet';
import { useExpenseMutations } from './expensesQueries';
import styles from './Finance.module.css';

/**
 * Record an expense (owner only). Marketing reveals Channel (required here, so Meta spend is never
 * left untagged) and Campaign, with the campaigns already on screen as suggestions. A retry after a
 * failure keeps the same client id, so it cannot record twice.
 */
export function AddExpenseSheet({
  campaigns,
  defaultCategory,
  onClose,
  onSaved,
}: {
  campaigns: string[];
  defaultCategory: ExpenseCategory | '';
  onClose: () => void;
  onSaved: (expense: ExpenseRow) => void;
}) {
  const { t } = useTranslation();
  const { create } = useExpenseMutations();
  const clientId = useRef(crypto.randomUUID());
  const today = todayIst();
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<ExpenseCategory>(defaultCategory || 'rent');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [channel, setChannel] = useState<MarketingChannel | ''>('');
  const [campaign, setCampaign] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const marketing = category === 'marketing';

  function submit() {
    const amountPaise = parseRupees(amount);
    if (!date) return setMessage(t('expenses.sheet.dateRequired'));
    if (amountPaise === null || amountPaise < 1) return setMessage(t('money.invalid'));
    if (marketing && !channel) return setMessage(t('expenses.sheet.channelRequired'));
    setMessage(null);
    create.mutate(
      {
        clientId: clientId.current,
        date,
        category,
        amountPaise,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(marketing
          ? {
              channel: channel as MarketingChannel,
              ...(campaign.trim() ? { campaign: campaign.trim() } : {}),
            }
          : {}),
      },
      { onSuccess: ({ expense }) => onSaved(expense) },
    );
  }

  return (
    <FormSheet
      title={t('expenses.sheet.title')}
      submitLabel={t('expenses.sheet.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={create.isPending}
      error={create.error}
      message={message}
      tall
    >
      <div className={styles.twoCols}>
        <Field id="exp-date" label={t('expenses.sheet.date')}>
          <input
            id="exp-date"
            className={styles.input}
            type="date"
            max={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field id="exp-category" label={t('expenses.category')}>
          <select
            id="exp-category"
            className={styles.input}
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`expenses.categories.${c}`)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <MoneyField
        id="exp-amount"
        label={t('expenses.sheet.amount')}
        value={amount}
        onChange={setAmount}
        hint={t('money.amountHint')}
      />
      {marketing && (
        <>
          <Field id="exp-channel" label={t('expenses.sheet.channel')}>
            <select
              id="exp-channel"
              className={styles.input}
              value={channel}
              onChange={(e) => setChannel(e.target.value as MarketingChannel | '')}
            >
              <option value="">{t('expenses.sheet.channelChoose')}</option>
              {MARKETING_CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {t(`expenses.channels.${c}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="exp-campaign"
            label={t('expenses.sheet.campaign')}
            hint={t('expenses.sheet.campaignHint')}
          >
            <input
              id="exp-campaign"
              className={styles.input}
              list="exp-campaigns"
              autoComplete="off"
              maxLength={CAMPAIGN_MAX}
              aria-describedby="exp-campaign-hint"
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
            />
            <datalist id="exp-campaigns">
              {campaigns.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
        </>
      )}
      <Field id="exp-note" label={t('expenses.sheet.note')} hint={t('expenses.sheet.noteHint')}>
        <textarea
          id="exp-note"
          className={styles.input}
          rows={2}
          maxLength={NOTE_MAX}
          aria-describedby="exp-note-hint"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormSheet>
  );
}
