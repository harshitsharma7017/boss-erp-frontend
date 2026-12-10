import { useTranslation } from 'react-i18next';

/** Stand-in for screens that arrive in later sprints. */
export function Placeholder({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return <h1>{t(titleKey)}</h1>;
}
