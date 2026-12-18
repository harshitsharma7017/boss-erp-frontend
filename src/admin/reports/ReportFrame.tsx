import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Loading } from '../../components/Loading';
import { Button, Card } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import fin from '../finance/Finance.module.css';
import { RangeCard } from './RangeCard';
import { useReportRange } from './reportRange';

/**
 * The range card, then the report's loading, error and range-error states, then the report itself.
 * Used by the Sales and Leads tabs; the query is made by the caller with the shared range.
 */
export function ReportFrame<T>({
  query,
  loadError,
  children,
}: {
  query: UseQueryResult<T>;
  loadError: string;
  children: (data: T) => ReactNode;
}) {
  const { t } = useTranslation();
  const { rangeOk } = useReportRange();
  const failedRange = query.error instanceof ApiError && query.error.code === 'range_invalid';
  return (
    <div className={fin.panel}>
      <RangeCard invalid={!rangeOk || failedRange} />
      {rangeOk && query.isPending && <Loading />}
      {rangeOk && query.isError && !failedRange && (
        <Card className={`${fin.alert} ${fin.filters}`}>
          <p role="alert">{loadError}</p>
          <Button onClick={() => void query.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {rangeOk && query.data && children(query.data)}
    </div>
  );
}
