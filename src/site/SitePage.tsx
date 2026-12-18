import { useTranslation } from 'react-i18next';
import { COACHES, PLANS, PROGRAMMES } from './demoData';
import { EnquiryForm } from './EnquiryForm';
import { SiteLayout } from './SiteLayout';
import { useSiteInfo } from './siteQueries';
import styles from './Site.module.css';

/**
 * A sample public website for BOSS Fitness. In the real product this is a separate static site on the
 * gym's domain; here it lives in the app only so the owner can see it. It is not linked from search.
 */
export default function SitePage() {
  const { t } = useTranslation('preview');
  const site = useSiteInfo().data;
  if (!site) return null;
  return (
    <SiteLayout>
      <main className={styles.main} id="top">
        <p className={styles.notice} role="note">
          {t('site.notice')}
        </p>
        <section className={styles.hero} aria-labelledby="hero-title">
          <h1 id="hero-title">{t('site.hero')}</h1>
          <p>{t('site.heroSub')}</p>
        </section>

        <section id="programmes" className={styles.section} aria-labelledby="programmes-title">
          <h2 id="programmes-title">{t('site.programmes.title')}</h2>
          <ul className={styles.grid}>
            {PROGRAMMES.map((p) => (
              <li key={p} className={styles.card}>
                <h3>{t(`site.programmes.${p}.name`)}</h3>
                <p className={styles.muted}>{t(`site.programmes.${p}.text`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="timings" className={styles.section} aria-labelledby="timings-title">
          <h2 id="timings-title">{t('site.timings.title')}</h2>
          <dl className={styles.facts}>
            {site.timings.map((x) => (
              <div key={x.days} className={styles.fact}>
                <dt>{t(`site.timings.${x.days}`)}</dt>
                <dd>{x.hours}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="coaches" className={styles.section} aria-labelledby="coaches-title">
          <h2 id="coaches-title">{t('site.coaches.title')}</h2>
          <ul className={styles.grid}>
            {COACHES.map((c) => (
              <li key={c.name} className={styles.card}>
                <h3>{c.name}</h3>
                <p className={styles.muted}>{t(`site.coaches.${c.focus}`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="plans" className={styles.section} aria-labelledby="plans-title">
          <h2 id="plans-title">{t('site.plans.title')}</h2>
          <ul className={styles.grid}>
            {PLANS.map((p) => (
              <li key={p} className={styles.card}>
                <h3>{t(`site.plans.${p}`)}</h3>
                <p className={styles.muted}>{t('site.plans.fees')}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="enquire" className={styles.section} aria-labelledby="enquire-title">
          <h2 id="enquire-title">{t('site.form.title')}</h2>
          <p className={styles.muted}>{t('site.form.intro')}</p>
          <EnquiryForm />
        </section>
      </main>
    </SiteLayout>
  );
}
