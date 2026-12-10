import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../lib/theme';
import styles from './ThemeToggle.module.css';

/** Light/dark switch. Pressed = dark mode on. */
export function ThemeToggle({ withLabel }: { withLabel?: boolean }) {
  const { t } = useTranslation();
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  const label = dark ? t('theme.switchToLight') : t('theme.switchToDark');
  const Icon = dark ? Sun : Moon;
  return (
    <button type="button" className={styles.toggle} onClick={toggle} aria-label={label}>
      <Icon size={16} aria-hidden="true" />
      {withLabel && <span>{label}</span>}
    </button>
  );
}
