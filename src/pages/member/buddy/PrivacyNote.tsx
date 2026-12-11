import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Card, LinkButton } from '../../../components/ui/ui';

/** Placeholder until the gym supplies the privacy policy text and grievance contact (open question 27). */
export function PrivacyNote() {
  const { t } = useTranslation();
  return (
    <Page icon={ShieldCheck} title={t('buddy.privacy.title')}>
      <Card pad>
        <p>{t('buddy.privacy.body')}</p>
        <LinkButton to="/member/buddy">{t('buddy.privacy.back')}</LinkButton>
      </Card>
    </Page>
  );
}
