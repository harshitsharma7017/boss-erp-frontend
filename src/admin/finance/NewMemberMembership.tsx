import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { CreateMemberWithMembership } from '@contract';
import { Loading } from '../../components/Loading';
import { todayIst } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import { CheckField } from './FinanceFields';
import { MembershipFields } from './MembershipFields';
import { PaymentFields } from './PaymentFields';
import { useMembershipForm } from './membershipForm';
import { usePaymentForm } from './paymentForm';
import { useCatalog } from './financeQueries';
import styles from './Finance.module.css';

/** What the Add member sheet reads when it submits: nothing chosen, an error key, or the two bodies. */
export type NewMembershipBuild =
  | null
  | { error: string; values?: Record<string, string> }
  | {
      membership: NonNullable<CreateMemberWithMembership['membership']>;
      payment?: CreateMemberWithMembership['payment'];
    };

/** What the sheet can ask the section for when it submits. */
export interface NewMembershipHandle {
  build: () => NewMembershipBuild;
}

function Body({
  catalog,
  handle,
}: {
  catalog: NonNullable<ReturnType<typeof useCatalog>['data']>;
  handle: Ref<NewMembershipHandle>;
}) {
  const { t, i18n } = useTranslation();
  const form = useMembershipForm(catalog, { startDate: todayIst(), optional: true });
  const payForm = usePaymentForm(form.pricePaise);
  const [payNow, setPayNow] = useState(false);
  // One client id per attempt: a retry after a lost response never makes two memberships or payments.
  const ids = useRef({ membership: crypto.randomUUID(), payment: crypto.randomUUID() });

  useImperativeHandle(handle, () => ({
    build: () => {
      if (!form.modeId) return null;
      const body = form.body();
      if (!body) return { error: 'membership.fields.planRequired' };
      if (!form.startDate) return { error: 'membership.fields.startRequired' };
      const membership = { clientId: ids.current.membership, ...body };
      if (!payNow) return { membership };
      const pay = payForm.body();
      if ('error' in pay) return { error: pay.error };
      if (pay.body.amountPaise > form.pricePaise) {
        return {
          error: 'finance.errors.overpayment',
          values: { balance: formatInr(form.pricePaise, i18n.language) },
        };
      }
      return { membership, payment: { clientId: ids.current.payment, ...pay.body } };
    },
  }));

  return (
    <fieldset className={styles.form}>
      <legend className={styles.legend}>{t('membership.fields.section')}</legend>
      <MembershipFields form={form} catalog={catalog} optional idPrefix="nm" />
      {form.modeId && form.planId && (
        <>
          <CheckField
            id="nm-paynow"
            label={t('membership.fields.payNow')}
            checked={payNow}
            onChange={setPayNow}
          />
          {payNow && <PaymentFields form={payForm} idPrefix="nm-pay" />}
        </>
      )}
    </fieldset>
  );
}

/**
 * The "Membership" section of the Add member sheet (members only): "No membership yet" or a mode
 * that fills in the rest, with an optional first payment. The sheet reads the result through `ref`.
 */
export function NewMemberMembership({ ref }: { ref: Ref<NewMembershipHandle> }) {
  const { t } = useTranslation();
  const catalog = useCatalog();
  if (catalog.isPending) return <Loading />;
  if (!catalog.data) return <p className={styles.hint}>{t('membership.fields.unavailable')}</p>;
  return <Body catalog={catalog.data} handle={ref} />;
}
