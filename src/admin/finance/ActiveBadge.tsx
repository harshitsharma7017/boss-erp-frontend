import { useTranslation } from 'react-i18next';
import { Badge } from '../../components/ui/ui';

/** Active or Archived, in words. */
export function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useTranslation();
  return (
    <Badge tone={active ? 'success' : 'neutral'}>
      {t(active ? 'catalog.active' : 'catalog.archived')}
    </Badge>
  );
}
