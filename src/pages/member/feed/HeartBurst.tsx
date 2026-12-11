import { Heart } from 'lucide-react';
import { useMediaQuery } from '../../../lib/useMediaQuery';
import styles from './Feed.module.css';

/** Double-tap feedback: scales and fades in under 350 ms. Not rendered under reduced motion. */
export function HeartBurst({ burstKey }: { burstKey: number }) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  if (burstKey === 0 || reduced) return null;
  return (
    <span key={burstKey} className={styles.burst} data-testid="heart-burst" aria-hidden="true">
      <Heart size={72} fill="currentColor" />
    </span>
  );
}
