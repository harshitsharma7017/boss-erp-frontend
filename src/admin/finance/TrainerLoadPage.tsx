import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CircleCheck } from 'lucide-react';
import { TRAINER_CLIENT_LIMIT_MAX } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card, EmptyState, Table } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { Field } from './FinanceFields';
import { financeErrorMessage } from './financeErrors';
import { useTrainerLimitMutation, useTrainerLoad } from './financeQueries';
import styles from './Finance.module.css';

/** "Over limit" with an icon, or "Within limit": always words. */
function LimitBadge({ over }: { over: boolean }) {
  const { t } = useTranslation();
  const Icon = over ? AlertTriangle : CircleCheck;
  return (
    <Badge tone={over ? 'critical' : 'success'}>
      <Icon size={12} aria-hidden="true" />
      {t(over ? 'trainers.over' : 'trainers.within')}
    </Badge>
  );
}

/** Owner and admin: clients per trainer against the gym-wide limit, with the Add trainer prompt. */
export function TrainerLoadPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const phoneView = useMediaQuery('(max-width: 767px)');
  const load = useTrainerLoad();
  const setLimit = useTrainerLimitMutation();
  const [limitText, setLimitText] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const data = load.data;
  const over = data?.trainers.filter((x) => x.over) ?? [];

  function saveLimit() {
    const n = Number(limitText);
    if (!Number.isInteger(n) || n < 1 || n > TRAINER_CLIENT_LIMIT_MAX) {
      return setMessage(t('trainers.limitInvalid', { max: TRAINER_CLIENT_LIMIT_MAX }));
    }
    setMessage(null);
    setLimit.mutate(n, {
      onSuccess: () => {
        setLimitText(null);
        setSaved(true);
      },
    });
  }

  const nameLink = (id: string, firstName: string) => (
    <Link className={styles.link} to={`/admin/trainers/${id}`}>
      {firstName}
    </Link>
  );

  return (
    <Page title={t('trainers.title')}>
      {load.isPending && <Loading />}
      {load.isError && (
        <Card className={`${styles.alert} ${styles.filters}`}>
          <p role="alert">{t('finance.loadError')}</p>
          <Button onClick={() => void load.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {data && (
        <div className={styles.panel}>
          {over.length > 0 && (
            <div className={styles.banner} role="status">
              <span className={styles.bannerText}>
                <AlertTriangle size={16} aria-hidden="true" />
                <span className={styles.stack}>
                  {over.map((x) => (
                    <span key={x.trainer.id}>
                      {t('trainers.overBanner', {
                        name: x.trainer.firstName,
                        count: x.clients,
                        limit: data.limit,
                      })}
                    </span>
                  ))}
                </span>
              </span>
              <Link className={styles.bannerLink} to="/admin/users?add=trainer">
                {t('trainers.addTrainer')}
              </Link>
            </div>
          )}

          <Card as="section" className={styles.section} aria-labelledby="tl-limit">
            <h2 id="tl-limit">{t('trainers.limit')}</h2>
            {isOwner ? (
              <form
                className={styles.form}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  saveLimit();
                }}
              >
                <Field
                  id="tl-limit-input"
                  label={t('trainers.limitLabel')}
                  hint={t('trainers.limitHint')}
                >
                  <input
                    id="tl-limit-input"
                    className={styles.input}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={TRAINER_CLIENT_LIMIT_MAX}
                    aria-describedby="tl-limit-input-hint"
                    value={limitText ?? String(data.limit)}
                    onChange={(e) => {
                      setLimitText(e.target.value);
                      setSaved(false);
                    }}
                  />
                </Field>
                {(message || setLimit.error) && (
                  <p role="alert" className={styles.error}>
                    {message ?? financeErrorMessage(t, setLimit.error, i18n.language)}
                  </p>
                )}
                <div className={styles.actions}>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={setLimit.isPending || limitText === null}
                  >
                    {t('trainers.saveLimit')}
                  </Button>
                </div>
                <p role="status" className={styles.notice}>
                  {saved ? t('trainers.limitSaved', { limit: data.limit }) : ''}
                </p>
              </form>
            ) : (
              <p>{t('trainers.limitIs', { limit: data.limit })}</p>
            )}
          </Card>

          {data.trainers.length === 0 && (
            <Card>
              <EmptyState title={t('trainers.none')} />
            </Card>
          )}
          {data.trainers.length > 0 && !phoneView && (
            <Card>
              <Table label={t('trainers.title')}>
                <thead>
                  <tr>
                    <th scope="col">{t('trainers.columns.trainer')}</th>
                    <th scope="col">{t('trainers.columns.clients')}</th>
                    <th scope="col">{t('trainers.columns.limit')}</th>
                    <th scope="col">{t('trainers.columns.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trainers.map((x) => (
                    <tr key={x.trainer.id}>
                      <th scope="row">{nameLink(x.trainer.id, x.trainer.firstName)}</th>
                      <td className={styles.num}>{x.clients}</td>
                      <td className={styles.num}>{data.limit}</td>
                      <td>
                        <LimitBadge over={x.over} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
          {data.trainers.length > 0 && phoneView && (
            <ul className={styles.cards}>
              {data.trainers.map((x) => (
                <Card as="li" key={x.trainer.id} className={styles.card}>
                  <div className={styles.cardTop}>
                    {nameLink(x.trainer.id, x.trainer.firstName)}
                    <LimitBadge over={x.over} />
                  </div>
                  <div className={styles.cardLine}>
                    <span>
                      {t('trainers.clientsOfLimit', { count: x.clients, limit: data.limit })}
                    </span>
                  </div>
                </Card>
              ))}
            </ul>
          )}
        </div>
      )}
    </Page>
  );
}
