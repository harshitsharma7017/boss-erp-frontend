import { ReceiptPage } from '../../../admin/finance/ReceiptPage';

/** A member's own receipt: the member endpoint returns it only for their own payments. */
export default function MemberReceiptPage() {
  return <ReceiptPage scope="member" backTo="/member/membership" />;
}
