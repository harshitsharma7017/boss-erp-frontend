import { Hourglass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from './ui/EmptyState';
import { PageBody, PageHeader } from './ui/PageHeader';

/** Stand-in for screens that arrive in later sprints (empty-state look). */
export function Placeholder({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t(titleKey)} />
      <PageBody>
        <EmptyState
          icon={Hourglass}
          title={t('placeholder.title')}
          description={t('placeholder.body')}
        />
      </PageBody>
    </>
  );
}
