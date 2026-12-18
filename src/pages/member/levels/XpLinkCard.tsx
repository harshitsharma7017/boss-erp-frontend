import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { ProgressBar } from '../../../preview/ui/forms';
import { SampleTag } from '../../../preview/ui/SampleTag';
import profile from '../../profile/MemberProfile.module.css';
import { useLevels } from './levelsQueries';
import styles from './Levels.module.css';

/** The Profile's level card: "Level 7 · 2,340 XP", a link to the Levels page, marked as sample data. */
export default function XpLinkCard() {
  const { t, i18n } = useTranslation('preview');
  const data = useLevels().data;
  if (!data) return null;
  const nf = new Intl.NumberFormat(i18n.language);
  const next = t('levels.toNext', {
    xp: nf.format(data.nextLevelXp - data.xp),
    level: data.level + 1,
  });
  return (
    <Link to="/member/levels" className={`${profile.xp} ${styles.linkCard}`}>
      <span className={styles.linkTop}>
        <span className={profile.xpTotal}>
          {t('levels.card', { level: data.level, xp: nf.format(data.xp) })}
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </span>
      <ProgressBar
        label={t('levels.progress')}
        value={data.xp}
        max={data.nextLevelXp}
        text={next}
      />
      <span className={profile.xpNext}>{next}</span>
      <span>
        <SampleTag />
      </span>
    </Link>
  );
}
