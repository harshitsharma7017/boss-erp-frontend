import { useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  INQUIRY_IMPORT_MAX_BYTES,
  INQUIRY_IMPORT_MAX_ROWS,
  type ImportResult,
  type InquiryImportColumn,
} from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button, Table } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import { postLeadsCsv } from './importLeads';
import styles from './Inquiries.module.css';

const SHOWN_PROBLEMS = 20;

/** The API's reason for a failed upload, in words. Never says anything about the file's contents. */
function importErrorMessage(t: TFunction, err: unknown): string {
  const key = (k: string, o: Record<string, unknown> = {}) => t(`inquiries.import.errors.${k}`, o);
  if (!(err instanceof ApiError)) return key('generic');
  if (err.status === 403) return key('forbidden');
  if (err.code === 'csv_too_large') {
    const rows = err.details?.limit === 'rows';
    return key(rows ? 'csv_too_large_rows' : 'csv_too_large_bytes', {
      max: INQUIRY_IMPORT_MAX_ROWS,
    });
  }
  if (
    err.code === 'csv_malformed' ||
    err.code === 'not_csv' ||
    err.code === 'missing_file' ||
    err.code === 'rate_limited' ||
    err.code === 'missing_columns'
  ) {
    return key(err.code);
  }
  return key('generic');
}

/**
 * The counts of one import, adding up to the rows in the file: new, then each kind of duplicate, then
 * the rows with problems. Only counts and row numbers: nothing from the file is shown.
 */
function Counts({ result }: { result: ImportResult }) {
  const { t } = useTranslation();
  const k = (name: string) => t(`inquiries.import.${name}`);
  const lines: [string, number][] = [
    [result.dryRun ? k('created') : k('createdDone'), result.created],
    [k('externalLeadId'), result.duplicates.externalLeadId],
    [k('openInquiry'), result.duplicates.openInquiry],
    [k('member'), result.duplicates.member],
    [k('suppressed'), result.duplicates.suppressed],
    [k('invalid'), result.invalid.length],
  ];
  return (
    <Table label={k('tableCaption')}>
      <tbody>
        {lines.map(([label, n]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td className="mono">{n}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{k('rows')}</th>
          <td className="mono">{result.total}</td>
        </tr>
      </tfoot>
    </Table>
  );
}

function Problems({ result }: { result: ImportResult }) {
  const { t } = useTranslation();
  if (result.invalid.length === 0) return null;
  const shown = result.invalid.slice(0, SHOWN_PROBLEMS);
  const more = result.invalid.length - shown.length;
  return (
    <section aria-labelledby="imp-problems" className={styles.form}>
      <h3 id="imp-problems">{t('inquiries.import.invalidTitle')}</h3>
      <p className={styles.hint}>{t('inquiries.import.invalidHint')}</p>
      <ul>
        {shown.map((p) => (
          <li key={p.row}>
            {t('inquiries.import.invalidRow', {
              row: p.row,
              reason: t(`inquiries.import.reasons.${p.reason}`),
            })}
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className={styles.hint}>{t('inquiries.import.invalidMore', { count: more })}</p>
      )}
    </section>
  );
}

function ImportBody({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<'check' | 'import' | null>(null);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [outcome, setOutcome] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A newer choice of file makes an older answer stale.
  const ask = useRef(0);

  async function choose(next: File | null) {
    const mine = ++ask.current;
    setFile(next);
    setPreview(null);
    setOutcome(null);
    setError(null);
    setBusy(null);
    if (!next) return;
    if (next.size > INQUIRY_IMPORT_MAX_BYTES) {
      return setError(t('inquiries.import.errors.csv_too_large_bytes'));
    }
    setBusy('check');
    try {
      const result = await postLeadsCsv(next, true);
      if (mine === ask.current) setPreview(result);
    } catch (err) {
      if (mine === ask.current) setError(importErrorMessage(t, err));
    } finally {
      if (mine === ask.current) setBusy(null);
    }
  }

  async function run() {
    if (!file || !preview || busy) return;
    const mine = ++ask.current;
    setError(null);
    setBusy('import');
    try {
      const result = await postLeadsCsv(file, false);
      if (mine !== ask.current) return;
      if (result.created > 0) return onImported(result);
      setPreview(null);
      setOutcome(result);
    } catch (err) {
      if (mine === ask.current) setError(importErrorMessage(t, err));
    } finally {
      if (mine === ask.current) setBusy(null);
    }
  }

  const missing = preview?.missingColumns ?? [];
  const canImport = !!preview && missing.length === 0 && preview.created > 0 && !busy;
  const status = busy
    ? t(busy === 'check' ? 'inquiries.import.checking' : 'inquiries.import.importing')
    : outcome
      ? t('inquiries.import.noneAdded')
      : preview && missing.length === 0
        ? preview.created > 0
          ? t('inquiries.import.previewSummary', {
              created: preview.created,
              skipped: preview.total - preview.created,
            })
          : t('inquiries.import.nothingNew')
        : '';

  return (
    <div className={styles.form}>
      <p className={styles.hint}>
        {t('inquiries.import.intro', { rows: INQUIRY_IMPORT_MAX_ROWS })}
      </p>
      <div className={styles.field}>
        <label htmlFor="imp-file">{t('inquiries.import.file')}</label>
        <input
          id="imp-file"
          type="file"
          accept=".csv,text/csv"
          className={styles.input}
          aria-describedby="imp-file-hint"
          disabled={busy === 'import'}
          onChange={(e) => void choose(e.target.files?.[0] ?? null)}
        />
        <p id="imp-file-hint" className={styles.hint}>
          {t('inquiries.import.fileHint')}
        </p>
      </div>

      {/* Always in the page, so a change of its text is announced. */}
      <p role="status" className={styles.hint}>
        {status}
      </p>

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {preview && missing.length > 0 && (
        <p role="alert" className={styles.error}>
          {t('inquiries.import.missing', {
            columns: missing
              .map((c: InquiryImportColumn) => t(`inquiries.import.missingColumns.${c}`))
              .join(', '),
          })}
        </p>
      )}
      {preview && missing.length === 0 && (
        <>
          <h3>{t('inquiries.import.previewTitle')}</h3>
          <Counts result={preview} />
          <Problems result={preview} />
        </>
      )}
      {outcome && (
        <>
          <h3>{t('inquiries.import.resultTitle')}</h3>
          <Counts result={outcome} />
          <Problems result={outcome} />
        </>
      )}

      <div className={styles.actions}>
        <Button onClick={onClose}>{t('inquiries.import.close')}</Button>
        <Button variant="primary" disabled={!canImport} onClick={() => void run()}>
          {busy === 'import'
            ? t('inquiries.import.importing')
            : t('inquiries.import.submit', { count: preview?.created ?? 0 })}
        </Button>
      </div>
    </div>
  );
}

/**
 * Owner and admin: import the Meta Lead Ads CSV. Pick a file, read the dry-run counts, then import.
 * The body mounts afresh each time the sheet opens, so no file or result outlives it.
 */
export function ImportLeadsSheet({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('inquiries.import.title')} focusTitle tall>
      <ImportBody onClose={onClose} onImported={onImported} />
    </Sheet>
  );
}
