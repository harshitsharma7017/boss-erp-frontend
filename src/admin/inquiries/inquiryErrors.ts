import type { TFunction } from 'i18next';
import { ApiError } from '../../lib/api';

/** The API error code, when the error is an ApiError that has one. */
export const inquiryErrorCode = (err: unknown): string | undefined =>
  err instanceof ApiError ? err.code : undefined;

/** `member_exists` carries the member to offer Link for. */
export function errorMember(err: unknown): { id: string; firstName: string } | null {
  const m = err instanceof ApiError ? err.details?.member : undefined;
  return m && typeof m === 'object' && 'id' in m && 'firstName' in m
    ? (m as { id: string; firstName: string })
    : null;
}

/** `inquiry_exists` carries the open inquiry that already has the number. */
export function errorInquiryId(err: unknown): string | null {
  const id = err instanceof ApiError ? err.details?.inquiryId : undefined;
  return typeof id === 'string' ? id : null;
}

/** The API code mapped to `inquiries.errors.*`; anything unknown reads as the generic message. */
export function inquiryErrorMessage(t: TFunction, err: unknown): string {
  const code = inquiryErrorCode(err);
  const key = `inquiries.errors.${code}`;
  if (!code || !t(key, { defaultValue: '' })) return t('inquiries.errors.generic');
  return t(key, { name: errorMember(err)?.firstName ?? '' });
}
