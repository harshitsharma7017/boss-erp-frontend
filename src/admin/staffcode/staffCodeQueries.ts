// Imports only `api` and the contract. The staff check-in kiosk: the rotating trainer code, and the desk
// scanning a member's entry pass.
import { useMutation, useQuery } from '@tanstack/react-query';
import type { DeskQr, PassScanResult } from '@contract';
import { api } from '../../lib/api';

/** The trainer code rotates; fetched again before it expires and never kept after the page closes. */
export const useStaffQr = () =>
  useQuery({
    queryKey: ['attendance', 'staff-qr'],
    queryFn: () => api<DeskQr>('/attendance/display-qr'),
    refetchInterval: (q) => (q.state.data?.refreshAfterSeconds ?? 20) * 1000,
    refetchIntervalInBackground: true,
    gcTime: 0,
  });

/** Records the member's entry when the pass is good; a repeat on the same day records nothing new. */
export const usePassScan = () =>
  useMutation({
    mutationFn: (qr: string) =>
      api<PassScanResult>('/check-ins/pass-scan', { method: 'POST', body: { qr } }),
  });
