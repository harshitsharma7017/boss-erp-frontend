import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  NAME_MAX_CATALOG,
  OFFER_KINDS,
  type ModeDto,
  type OfferDto,
  type OfferKind,
  type PlanDto,
} from '@contract';
import { todayIst } from '../../lib/dates';
import { parseRupees, rupeesText } from '../../lib/money';
import { CheckField, Field, MoneyField } from './FinanceFields';
import { FormSheet } from './FormSheet';
import { useCatalogMutations } from './financeQueries';
import styles from './Finance.module.css';

/** Add or edit an offer: percent or a flat amount, a date window, and which plans (none ticked = every plan). */
export function OfferSheet({
  offer,
  plans,
  modes,
  onClose,
}: {
  offer: OfferDto | null;
  plans: PlanDto[];
  modes: ModeDto[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { create, update } = useCatalogMutations('offer');
  const clientId = useRef(crypto.randomUUID());
  const [name, setName] = useState(offer?.name ?? '');
  const [kind, setKind] = useState<OfferKind>(offer?.kind ?? 'percent');
  const [value, setValue] = useState(
    offer ? (offer.kind === 'flat' ? rupeesText(offer.value) : String(offer.value)) : '',
  );
  const [validFrom, setValidFrom] = useState(offer?.validFrom ?? todayIst());
  const [validTo, setValidTo] = useState(offer?.validTo ?? '');
  const [planIds, setPlanIds] = useState<string[]>(offer?.planIds ?? []);
  const [active, setActive] = useState(offer?.active ?? true);
  const [message, setMessage] = useState<string | null>(null);
  const mutation = offer ? update : create;
  const choices = plans.filter((p) => p.active || planIds.includes(p.id));

  function submit() {
    if (!name.trim()) return setMessage(t('catalog.offer.nameRequired'));
    let amount: number | null;
    if (kind === 'percent') {
      amount = /^\d{1,3}$/.test(value.trim()) ? Number(value) : null;
      if (amount === null || amount < 1 || amount > 100)
        return setMessage(t('catalog.offer.percentInvalid'));
    } else {
      amount = parseRupees(value);
      if (amount === null || amount < 1) return setMessage(t('money.invalid'));
    }
    if (!validFrom || !validTo) return setMessage(t('catalog.offer.datesRequired'));
    if (validTo < validFrom) return setMessage(t('finance.errors.offer_dates_invalid'));
    setMessage(null);
    const shared = { name: name.trim(), kind, value: amount, validFrom, validTo, planIds };
    if (offer) update.mutate({ id: offer.id, ...shared, active }, { onSuccess: onClose });
    else create.mutate({ clientId: clientId.current, ...shared }, { onSuccess: onClose });
  }

  return (
    <FormSheet
      title={t(offer ? 'catalog.offer.edit' : 'catalog.offer.add')}
      submitLabel={t('catalog.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={mutation.isPending}
      error={mutation.error}
      message={message}
      tall
    >
      <Field id="offer-name" label={t('catalog.offer.name')}>
        <input
          id="offer-name"
          className={styles.input}
          maxLength={NAME_MAX_CATALOG}
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <div className={styles.twoCols}>
        <Field id="offer-kind" label={t('catalog.offer.kind')}>
          <select
            id="offer-kind"
            className={styles.input}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as OfferKind);
              setValue('');
            }}
          >
            {OFFER_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`catalog.offer.kinds.${k}`)}
              </option>
            ))}
          </select>
        </Field>
        {kind === 'flat' ? (
          <MoneyField
            id="offer-value"
            label={t('catalog.offer.valueFlat')}
            value={value}
            onChange={setValue}
          />
        ) : (
          <Field id="offer-value" label={t('catalog.offer.valuePercent')}>
            <input
              id="offer-value"
              className={styles.input}
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
            />
          </Field>
        )}
      </div>
      <div className={styles.twoCols}>
        <Field id="offer-from" label={t('catalog.offer.validFrom')}>
          <input
            id="offer-from"
            className={styles.input}
            type="date"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
          />
        </Field>
        <Field id="offer-to" label={t('catalog.offer.validTo')}>
          <input
            id="offer-to"
            className={styles.input}
            type="date"
            value={validTo}
            onChange={(e) => setValidTo(e.target.value)}
          />
        </Field>
      </div>
      <fieldset className={styles.checks}>
        <legend className={styles.legend}>{t('catalog.offer.plans')}</legend>
        {choices.map((p) => (
          <CheckField
            key={p.id}
            id={`offer-plan-${p.id}`}
            label={`${modes.find((m) => m.id === p.modeId)?.name ?? ''} · ${p.name}`}
            checked={planIds.includes(p.id)}
            onChange={(on) =>
              setPlanIds((prev) => (on ? [...prev, p.id] : prev.filter((x) => x !== p.id)))
            }
          />
        ))}
      </fieldset>
      <p className={styles.hint}>{t('catalog.offer.plansHint')}</p>
      {offer && (
        <CheckField
          id="offer-active"
          label={t('catalog.activeLabel')}
          checked={active}
          onChange={setActive}
        />
      )}
    </FormSheet>
  );
}
