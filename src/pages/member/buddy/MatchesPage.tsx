import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import { Avatar, Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { formatSlot } from '../../../lib/dates';
import { LoadError, Skeleton } from './QueryState';
import { useMatches } from './buddyQueries';
import styles from './Cards.module.css';

/** The members I am matched with. */
export function MatchesPage() {
  const { t, i18n } = useTranslation();
  const matches = useMatches();
  if (matches.isPending) return <Skeleton />;
  if (matches.isError) return <LoadError onRetry={() => void matches.refetch()} />;
  if (matches.data.matches.length === 0) {
    return (
      <div className={styles.centered}>
        <Card className={styles.emptyCard}>
          <EmptyState icon={Users} title={t('buddy.empty.matches')}>
            <span className={styles.emptyActions}>
              <LinkButton to="/member/buddy" variant="primary">
                {t('buddy.empty.findBuddy')}
              </LinkButton>
            </span>
          </EmptyState>
        </Card>
      </div>
    );
  }
  return (
    <ul className={styles.list}>
      {matches.data.matches.map((m) => (
        <Card as="li" key={m.id} className={styles.card}>
          <div className={styles.head}>
            <Avatar name={m.partner.firstName} large ring />
            <div className={styles.who}>
              <h3 className={styles.name}>{m.partner.firstName}</h3>
              <span className={styles.mono}>
                {formatSlot(m.usualSlot, i18n.language)} · {t(`buddy.goal.${m.goal}`)}
              </span>
            </div>
            <LinkButton to={`/member/buddy/matches/${m.id}`} size="sm">
              {t('buddy.match.view')}
            </LinkButton>
          </div>
        </Card>
      ))}
    </ul>
  );
}
