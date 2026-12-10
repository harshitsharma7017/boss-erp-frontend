import { Hourglass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState } from './ui/ui';
import { Page } from './ui/Page';

/** Stand-in for screens whose backend arrives in later sprints: an empty state, no fake data. */
export function Placeholder({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <Page title={t(titleKey)}>
      <Card>
        <EmptyState icon={Hourglass} title={t('placeholder.title')}>
          {t('placeholder.body')}
        </EmptyState>
      </Card>
    </Page>
  );
}
