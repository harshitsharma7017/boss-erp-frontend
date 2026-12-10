import { initialsOf } from '../../lib/initials';
import styles from './Avatar.module.css';

/** Initials avatar (profile photos have no backend yet). Decorative: the name sits next to it. */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span
      className={styles.avatar}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {initialsOf(name)}
    </span>
  );
}
