import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ShiftCatalogItem, ShiftColor } from '@contract';
import { api } from './api';

/** Names and colours of every shift type (archived too) so any role can label roster entries. */
export function useShiftCatalog() {
  return useQuery({
    queryKey: ['shiftCatalog'],
    queryFn: () => api<{ shiftTypes: ShiftCatalogItem[] }>('/shift-types/catalog'),
    staleTime: 5 * 60_000,
  });
}

/** Palette for owner-made types. Colour is never the only signal: the name is always shown. */
export const SHIFT_COLOR_HEX: Record<ShiftColor, string> = {
  sky: '#2b7bd6',
  teal: '#12907f',
  violet: '#7a5af0',
  amber: '#c98410',
  rose: '#d8456b',
  slate: '#5d6672',
};

/** code -> display name. Built-ins use i18n; owner-made types use their stored name. */
export function useShiftName() {
  const { t } = useTranslation();
  const { data } = useShiftCatalog();
  return (code: string): string => {
    if (['MORNING', 'EVENING', 'SPLIT', 'OFF', 'CUSTOM'].includes(code)) return t(`shift.${code}`);
    return data?.shiftTypes.find((s) => s.code === code)?.name ?? t('shift.CUSTOM');
  };
}

export function useShiftColor() {
  const { data } = useShiftCatalog();
  return (code: string): ShiftColor | null =>
    data?.shiftTypes.find((s) => s.code === code)?.color ?? null;
}
