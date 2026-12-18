import { useTranslation } from 'react-i18next';
import type { MembershipResponse, RenewalRow } from '@contract';
import { Loading } from '../../components/Loading';
import { Sheet } from '../../components/Sheet';
import { MembershipSheet } from './MembershipSheet';
import { useMemberDetail } from './financeQueries';

/**
 * Renews from a Renewals row. The row has no suggested start date and the UI never works it out, so
 * this reads the member's detail (which carries the API's `suggestedStart`) and then opens the same
 * sheet as the member page.
 */
export function RenewSheet({
  row,
  onClose,
  onSaved,
}: {
  row: RenewalRow;
  onClose: () => void;
  onSaved: (result: MembershipResponse) => void;
}) {
  const { t } = useTranslation();
  const detail = useMemberDetail(row.member.id);
  if (!detail.data) {
    return (
      <Sheet open onClose={onClose} title={t('membership.sheet.loading')} focusTitle>
        {detail.isError ? <p role="alert">{t('finance.loadError')}</p> : <Loading />}
      </Sheet>
    );
  }
  return (
    <MembershipSheet
      member={{ id: row.member.id, firstName: row.member.firstName }}
      suggestedStart={detail.data.suggestedStart}
      renewFrom={row.membership}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
