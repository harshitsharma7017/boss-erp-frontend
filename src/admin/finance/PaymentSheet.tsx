import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MembershipSummary, PaymentResponse } from '@contract';
import { formatInr } from '../../lib/money';
import { FormSheet } from './FormSheet';
import { PaymentFields } from './PaymentFields';
import { usePaymentForm } from './paymentForm';
import { usePaymentMutations } from './financeQueries';

/** Record a payment against one membership: the amount starts at the balance and cannot pass it. */
export function PaymentSheet({
  membership,
  onClose,
  onSaved,
}: {
  membership: MembershipSummary;
  onClose: () => void;
  onSaved: (result: PaymentResponse) => void;
}) {
  const { t, i18n } = useTranslation();
  const { record } = usePaymentMutations();
  const clientId = useRef(crypto.randomUUID());
  const form = usePaymentForm(membership.balancePaise);
  const [message, setMessage] = useState<string | null>(null);

  function submit() {
    const result = form.body();
    if ('error' in result) return setMessage(t(result.error));
    if (result.body.amountPaise > membership.balancePaise) {
      return setMessage(
        t('finance.errors.overpayment', {
          balance: formatInr(membership.balancePaise, i18n.language),
        }),
      );
    }
    setMessage(null);
    record.mutate(
      { membershipId: membership.id, clientId: clientId.current, ...result.body },
      { onSuccess: onSaved },
    );
  }

  return (
    <FormSheet
      title={t('payments.sheet.title', { name: membership.member.firstName })}
      submitLabel={t('payments.sheet.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={record.isPending}
      error={record.error}
      message={message}
      tall
    >
      <p>
        {t('payments.sheet.balance', {
          plan: membership.plan.name,
          balance: formatInr(membership.balancePaise, i18n.language),
        })}
      </p>
      <PaymentFields form={form} idPrefix="pay" />
    </FormSheet>
  );
}
