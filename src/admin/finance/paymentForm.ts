import { useState } from 'react';
import { PAYMENT_METHODS, REFERENCE_MAX, type PaymentMethod, type RecordPayment } from '@contract';
import { addDays, todayIst } from '../../lib/dates';
import { parseRupees, rupeesText } from '../../lib/money';

export { PAYMENT_METHODS, REFERENCE_MAX };

/** How far back a payment may be dated (the API enforces it; this only sets the date picker's min). */
export const PAYMENT_BACKDATE_DAYS = 30;

export interface PaymentForm {
  /** The amount as typed; before the person types it follows `suggestedPaise`. */
  amountText: string;
  method: PaymentMethod;
  reference: string;
  receivedOn: string;
  setAmountText: (text: string) => void;
  setMethod: (m: PaymentMethod) => void;
  setReference: (text: string) => void;
  setReceivedOn: (day: string) => void;
  /** The request body, or the i18n key of what is wrong. */
  body: () => { body: Omit<RecordPayment, 'clientId'> } | { error: string };
}

/** State for the payment fields. `suggestedPaise` is the default amount (the balance, or the price). */
export function usePaymentForm(suggestedPaise: number): PaymentForm {
  const [typed, setTyped] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [receivedOn, setReceivedOn] = useState(() => todayIst());
  const amountText = typed ?? (suggestedPaise > 0 ? rupeesText(suggestedPaise) : '');
  return {
    amountText,
    method,
    reference,
    receivedOn,
    setAmountText: setTyped,
    setMethod,
    setReference,
    setReceivedOn,
    body: () => {
      const amountPaise = parseRupees(amountText);
      if (amountPaise === null || amountPaise < 1) return { error: 'money.invalid' };
      const ref = reference.trim();
      if (ref.includes('@')) return { error: 'finance.errors.reference_not_allowed' };
      if (!receivedOn) return { error: 'payments.dateRequired' };
      return {
        body: { amountPaise, method, receivedOn, ...(ref ? { reference: ref } : {}) },
      };
    },
  };
}

export const earliestPaymentDate = (): string => addDays(todayIst(), -PAYMENT_BACKDATE_DAYS);
