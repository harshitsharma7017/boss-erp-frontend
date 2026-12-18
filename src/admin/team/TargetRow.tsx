import { useTranslation } from 'react-i18next';
import { ProgressBar } from '../../preview/ui/forms';
import type { StaffTarget } from '../../preview/types/team';
import { percentOf, targetFigure, targetName } from './targetFormat';
import styles from './Team.module.css';

/** One target: its name, the figures in words, and a bar with a spoken value. `children` are its controls. */
export function TargetRow({ row, children }: { row: StaffTarget; children?: React.ReactNode }) {
  const { t, i18n } = useTranslation('preview');
  const lang = i18n.language;
  const actual = targetFigure(row, row.actual, lang);
  const target = targetFigure(row, row.target, lang);
  const percent = percentOf(row.actual, row.target);
  const name = targetName(t, row);
  return (
    <li className={styles.targetRow}>
      <div className={styles.targetTop}>
        <span className={styles.targetLabel}>{name}</span>
        <span className={styles.figures}>
          {t('team.targets.figures', { actual, target })} ·{' '}
          {t('team.targets.percent', { n: percent })}
        </span>
      </div>
      <ProgressBar
        label={name}
        value={row.actual}
        max={row.target}
        text={t('team.targets.progressText', { actual, target, percent })}
      />
      {children}
    </li>
  );
}
