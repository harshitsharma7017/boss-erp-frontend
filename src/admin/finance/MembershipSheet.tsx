import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Catalog, MembershipResponse, MembershipSummary } from '@contract';
import { Sheet } from '../../components/Sheet';
import { Loading } from '../../components/Loading';
import { todayIst } from '../../lib/dates';
import { parseRupees } from '../../lib/money';
import { MoneyField } from './FinanceFields';
import { FormSheet } from './FormSheet';
import { MembershipFields } from './MembershipFields';
import { useMembershipForm } from './membershipForm';
import { useCatalog, useMembershipMutations } from './financeQueries';

export interface MembershipSheetProps {
  member: { id: string; firstName: string };
  /** The start date the API suggests (the day after the last end, or today). */
  suggestedStart: string;
  /** Renewing: the membership being renewed. */
  renewFrom?: MembershipSummary | null;
  /** Owner only: record a membership that began before the app, with what was already paid. */
  existing?: boolean;
  onClose: () => void;
  onSaved: (result: MembershipResponse) => void;
}

function Body({ catalog, ...props }: MembershipSheetProps & { catalog: Catalog }) {
  const { member, suggestedStart, renewFrom, existing, onClose, onSaved } = props;
  const { t } = useTranslation();
  const { create } = useMembershipMutations();
  const clientId = useRef(crypto.randomUUID());
  const today = todayIst();
  const form = useMembershipForm(catalog, {
    startDate: existing ? today : suggestedStart,
    renewFrom,
  });
  const [prior, setPrior] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  function submit() {
    const base = form.body(renewFrom ? { previousMembershipId: renewFrom.id } : undefined);
    if (!base) return setMessage(t('membership.fields.planRequired'));
    if (!form.startDate) return setMessage(t('membership.fields.startRequired'));
    let migrated: { source: 'migrated'; soldOn: string; priorPaidPaise: number } | null = null;
    if (existing) {
      const priorPaidPaise = prior.trim() ? parseRupees(prior) : 0;
      if (priorPaidPaise === null) return setMessage(t('money.invalid'));
      migrated = { source: 'migrated', soldOn: form.startDate, priorPaidPaise };
    }
    setMessage(null);
    create.mutate(
      {
        clientId: clientId.current,
        memberId: member.id,
        ...base,
        ...(migrated ? { ...migrated, offerId: null } : {}),
      },
      { onSuccess: onSaved },
    );
  }

  const title = renewFrom
    ? t('membership.sheet.renew', { name: member.firstName })
    : existing
      ? t('membership.sheet.existing', { name: member.firstName })
      : t('membership.sheet.start', { name: member.firstName });
  return (
    <FormSheet
      title={title}
      submitLabel={t(existing ? 'membership.sheet.saveExisting' : 'membership.sheet.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={create.isPending}
      error={create.error}
      message={message}
      tall
    >
      {existing && <p>{t('membership.sheet.existingHint')}</p>}
      <MembershipFields
        form={form}
        catalog={catalog}
        idPrefix="ms"
        hideOffer={existing}
        maxStart={existing ? today : undefined}
      />
      {existing && (
        <MoneyField
          id="ms-prior"
          label={t('membership.sheet.priorPaid')}
          hint={t('membership.sheet.priorPaidHint')}
          required={false}
          value={prior}
          onChange={setPrior}
        />
      )}
    </FormSheet>
  );
}

/** Sell a membership to an existing member: a new one, a renewal, or (owner) an existing one. */
export function MembershipSheet(props: MembershipSheetProps) {
  const { t } = useTranslation();
  const catalog = useCatalog();
  if (!catalog.data) {
    return (
      <Sheet open onClose={props.onClose} title={t('membership.sheet.loading')} focusTitle>
        {catalog.isError ? <p role="alert">{t('finance.loadError')}</p> : <Loading />}
      </Sheet>
    );
  }
  return <Body {...props} catalog={catalog.data} />;
}
