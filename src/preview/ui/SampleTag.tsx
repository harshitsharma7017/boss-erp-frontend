import { useTranslation } from 'react-i18next';
import { FlaskConical } from 'lucide-react';
import { Badge } from '../../components/ui/ui';

/** Marks sample figures in words, with an icon: never colour alone. First item of every staff preview page. */
export function SampleTag() {
  const { t } = useTranslation();
  return (
    <Badge>
      <FlaskConical size={12} aria-hidden="true" />
      {t('preview.sampleTag')}
    </Badge>
  );
}
