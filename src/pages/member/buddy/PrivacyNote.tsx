import { useTranslation } from 'react-i18next';
import { Page } from '../../../components/ui/Page';
import { Card } from '../../../components/ui/ui';

/** Placeholder until the gym supplies the privacy policy text and grievance contact (open question 27). */
export function PrivacyNote() {
  const { t } = useTranslation();
  return (
    <Page title={t('buddy.privacy.title')} backTo="/member/buddy">
      <Card pad>
        <p>{t('buddy.privacy.body')}</p>
      </Card>
    </Page>
  );
}
