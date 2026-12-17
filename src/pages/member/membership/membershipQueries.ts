// Imports only `api` and the contract (the Profile page, in the main bundle, uses `useMyMembership`).
import { useQuery } from '@tanstack/react-query';
import type { MyMembership, MyPayments } from '@contract';
import { api } from '../../../lib/api';

export const MY_MEMBERSHIP_KEY = ['me', 'membership'] as const;

/** The signed-in member's own memberships (current, upcoming, history). The API computes every state. */
export const useMyMembership = () =>
  useQuery({
    queryKey: MY_MEMBERSHIP_KEY,
    queryFn: () => api<MyMembership>('/members/me/membership'),
    retry: false,
  });

/** The member's own payments, newest first, voided ones included. */
export const useMyPayments = () =>
  useQuery({
    queryKey: [...MY_MEMBERSHIP_KEY, 'payments'],
    queryFn: () => api<MyPayments>('/members/me/payments'),
    retry: false,
  });
