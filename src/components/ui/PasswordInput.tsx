import { useState, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import styles from './PasswordInput.module.css';

/**
 * A password field with an eye button inside it to show or hide what was typed (sign-in, first
 * password change, Profile). The page keeps its own input look through `className`; `fieldLabel`
 * names the field in the button's label ("Show Password").
 */
export function PasswordInput({
  className,
  fieldLabel,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { fieldLabel: string }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className={styles.wrap}>
      <input
        {...rest}
        type={shown ? 'text' : 'password'}
        className={[className, styles.input].filter(Boolean).join(' ')}
        // A shown password is still a password: no autocorrect or capitalising on phones.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <button
        type="button"
        className={styles.toggle}
        aria-label={t(shown ? 'profile.hide' : 'profile.show', { field: fieldLabel })}
        aria-pressed={shown}
        aria-controls={rest.id}
        onClick={() => setShown((s) => !s)}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
