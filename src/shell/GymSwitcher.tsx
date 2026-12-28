import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ALL_GYMS } from '@contract';
import { useGyms } from '../admin/gyms/gymQueries';
import { gymChoice, setGymChoice, subscribeGymChoice } from '../lib/gymChoice';
import styles from './AppShell.module.css';

/** Queries that do not depend on the gym: kept when the owner switches. */
const GYM_FREE = new Set(['me', 'gyms']);

/**
 * The owner's gym switcher (docs/multi-gym-plan.md, MG-12): one gym at a time, or All gyms for the
 * dashboards and reports. Shown only once there are two or more active gyms. Switching drops every
 * cached gym query, so no screen shows the previous gym's data, and refetches what is on screen.
 */
function useGymChoice() {
  const qc = useQueryClient();
  const gyms = useGyms();
  const active = (gyms.data?.gyms ?? []).filter((g) => g.active);
  const choice = useSyncExternalStore(subscribeGymChoice, gymChoice);
  const choose = (next: string | null) => {
    setGymChoice(next);
    void qc.resetQueries({ predicate: (q) => !GYM_FREE.has(String(q.queryKey[0])) });
  };
  return { gyms, active, choice, choose };
}

export function GymSwitcher() {
  const { t } = useTranslation();
  const { gyms, active, choice, choose } = useGymChoice();

  const valid = choice === ALL_GYMS || active.some((g) => g.id === choice);
  useEffect(() => {
    if (!gyms.data) return;
    // One gym: the API uses it without a header. Several: start in the first one.
    if (active.length <= 1 && choice) choose(null);
    else if (active.length > 1 && !valid) choose(active[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gyms.data, active.length, valid]);

  if (active.length <= 1) return null;
  return (
    <label className={styles.gymSwitcher}>
      <span className={styles.gymLabel}>{t('gyms.switcher')}</span>
      <select
        className={styles.gymSelect}
        value={valid ? (choice ?? '') : ''}
        onChange={(e) => choose(e.target.value)}
      >
        {active.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
        <option value={ALL_GYMS}>{t('gyms.all')}</option>
      </select>
    </label>
  );
}

/**
 * Above every page while the owner views All gyms: lists and reports cover every gym, but adding or
 * changing anything needs one gym (the API answers gym_required), so say so and offer the gyms here.
 */
export function AllGymsNote() {
  const { t } = useTranslation();
  const { active, choice, choose } = useGymChoice();
  if (choice !== ALL_GYMS || active.length <= 1) return null;
  return (
    <div className={styles.allGyms} role="note">
      <p>{t('gyms.allNote')}</p>
      <select
        className={styles.allGymsSelect}
        aria-label={t('gyms.pick')}
        value=""
        onChange={(e) => choose(e.target.value)}
      >
        <option value="" disabled>
          {t('gyms.pick')}
        </option>
        {active.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </div>
  );
}
