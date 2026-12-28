import { importResultSchema, type ImportResult } from '@contract';
import { API_BASE, ApiError, CREDENTIALS, authHeaders } from '../../lib/api';

/**
 * Sends the Meta Lead Ads CSV as multipart (`file`). The file lives in memory only: never in storage,
 * never in a URL, never logged. `dryRun` checks it and writes nothing.
 */
export async function postLeadsCsv(file: File, dryRun: boolean): Promise<ImportResult> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/admin/inquiries/import${dryRun ? '?dryRun=true' : ''}`, {
    method: 'POST',
    headers: { Accept: 'application/json', ...(await authHeaders('POST')) },
    credentials: CREDENTIALS,
    body: form,
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { message?: string; code?: string } } | null)?.error;
    throw new ApiError(res.status, err?.message ?? res.statusText, err?.code, err);
  }
  return importResultSchema.parse(data);
}
