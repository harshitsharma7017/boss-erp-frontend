import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { UserListItem } from '@contract';
import { api } from '../../lib/api';
import { gymChoice } from '../../lib/gymChoice';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { useGyms } from './gymQueries';
import styles from './Gyms.module.css';

/**
 * Owner only (docs/multi-gym-plan.md, MG-09): move someone from the switcher's gym to another one.
 * A member leaves Gym Buddy in the old gym; their memberships and payments stay in its books.
 */
export function MoveGymSheet({
  user,
  onClose,
  onMoved,
}: {
  user: UserListItem | null;
  onClose: () => void;
  onMoved: () => void;
}) {
  const { t } = useTranslation();
  const gyms = useGyms(!!user);
  const others = (gyms.data?.gyms ?? []).filter((g) => g.active && g.id !== gymChoice());
  const [to, setTo] = useState('');
  const target = to || others[0]?.id || '';
  const move = useMutation({
    mutationFn: () =>
      api(`/users/${user!.id}/move-gym`, { method: 'POST', body: { gymId: target } }),
    onSuccess: () => {
      onMoved();
      onClose();
    },
  });

  return (
    <Sheet
      open={!!user}
      onClose={onClose}
      title={t('gyms.moveTitle', { name: user?.firstName ?? '' })}
    >
      <div className={styles.form}>
        <label className={styles.field}>
          <span>{t('gyms.moveTo')}</span>
          <select className={styles.input} value={target} onChange={(e) => setTo(e.target.value)}>
            {others.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <p className={styles.hint}>
          {user?.role === 'member' ? t('gyms.moveMemberNote') : t('gyms.moveStaffNote')}
        </p>
        {move.isError && (
          <p role="alert" className={styles.error}>
            {t('gyms.failed')}
          </p>
        )}
        <div className={styles.actions}>
          <Button
            variant="primary"
            disabled={!target || move.isPending}
            onClick={() => move.mutate()}
          >
            {t('gyms.move')}
          </Button>
          <Button onClick={onClose}>{t('gyms.cancel')}</Button>
        </div>
      </div>
    </Sheet>
  );
}
