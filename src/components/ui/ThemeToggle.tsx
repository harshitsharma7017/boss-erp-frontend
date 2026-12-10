import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../lib/theme';
import { IconButton } from './Button';

/** Client-only light/dark switch; the choice is kept in localStorage. */
export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, toggle } = useTheme();
  return (
    <IconButton
      icon={theme === 'dark' ? Sun : Moon}
      label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
      onClick={toggle}
    />
  );
}
