import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Plus } from 'lucide-react';
import { GYM_CODE_RE, type Gym } from '@contract';
import { ApiError } from '../../lib/api';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card, EmptyState } from '../../components/ui/ui';
import { useCreateGym, useGyms, useUpdateGym } from './gymQueries';
import styles from './Gyms.module.css';

const errorText = (err: unknown, t: (k: string) => string) =>
  err instanceof ApiError && err.code === 'gym_code_taken' ? t('gyms.codeTaken') : t('gyms.failed');

function CreateGym() {
  const { t } = useTranslation();
  const create = useCreateGym();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('');
  const [copyFrom, setCopyFrom] = useState('');
  const gyms = useGyms();
  const codeOk = GYM_CODE_RE.test(code.trim().toUpperCase());

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !codeOk) return;
    create.mutate(
      {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        city: city.trim(),
        ...(copyFrom ? { copyCatalogFrom: copyFrom } : {}),
      },
      {
        onSuccess: () => {
          setName('');
          setCode('');
          setCity('');
          setCopyFrom('');
        },
      },
    );
  };

  return (
    <Card pad as="section" aria-labelledby="new-gym">
      <form className={styles.form} onSubmit={submit}>
        <h2 id="new-gym">{t('gyms.new')}</h2>
        <div className={styles.fields}>
          <label className={styles.field}>
            <span>{t('gyms.name')}</span>
            <input
              className={styles.input}
              value={name}
              maxLength={80}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            <span>{t('gyms.code')}</span>
            <input
              className={styles.input}
              value={code}
              maxLength={6}
              required
              aria-describedby="gym-code-hint"
              autoCapitalize="characters"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </label>
          <label className={styles.field}>
            <span>{t('gyms.city')}</span>
            <input
              className={styles.input}
              value={city}
              maxLength={60}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>
        </div>
        <label className={styles.field}>
          <span>{t('gyms.copyFrom')}</span>
          <select
            className={styles.input}
            value={copyFrom}
            onChange={(e) => setCopyFrom(e.target.value)}
          >
            <option value="">{t('gyms.copyNone')}</option>
            {(gyms.data?.gyms ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <p id="gym-code-hint" className={styles.hint}>
          {t('gyms.codeHint')}
        </p>
        {create.isError && (
          <p role="alert" className={styles.error}>
            {errorText(create.error, t)}
          </p>
        )}
        <div className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            icon={Plus}
            disabled={create.isPending || !name.trim() || !codeOk}
          >
            {t('gyms.create')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function GymRow({ gym }: { gym: Gym }) {
  const { t } = useTranslation();
  const update = useUpdateGym();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(gym.name);
  const [city, setCity] = useState(gym.city);

  const save = (e: FormEvent) => {
    e.preventDefault();
    update.mutate(
      { id: gym.id, name: name.trim(), city: city.trim() },
      { onSuccess: () => setEditing(false) },
    );
  };

  return (
    <li className={styles.row}>
      {editing ? (
        <form className={styles.editForm} onSubmit={save}>
          <label className={styles.field}>
            <span>{t('gyms.name')}</span>
            <input
              className={styles.input}
              value={name}
              maxLength={80}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            <span>{t('gyms.city')}</span>
            <input
              className={styles.input}
              value={city}
              maxLength={60}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>
          <div className={styles.actions}>
            <Button type="submit" variant="primary" size="sm" disabled={update.isPending}>
              {t('gyms.save')}
            </Button>
            <Button size="sm" onClick={() => setEditing(false)}>
              {t('gyms.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className={styles.info}>
            <p className={styles.name}>
              {gym.name} <span className={styles.code}>{gym.code}</span>
            </p>
            {gym.city && <p className={styles.city}>{gym.city}</p>}
          </div>
          <Badge tone={gym.active ? 'success' : 'neutral'}>
            {gym.active ? t('gyms.active') : t('gyms.archived')}
          </Badge>
          <div className={styles.actions}>
            <Button size="sm" onClick={() => setEditing(true)}>
              {t('gyms.edit')}
            </Button>
            <Button
              size="sm"
              variant={gym.active ? 'ghost' : 'secondary'}
              disabled={update.isPending}
              onClick={() => update.mutate({ id: gym.id, active: !gym.active })}
            >
              {gym.active ? t('gyms.archive') : t('gyms.restore')}
            </Button>
          </div>
        </>
      )}
      {update.isError && (
        <p role="alert" className={styles.error}>
          {errorText(update.error, t)}
        </p>
      )}
    </li>
  );
}

/** Owner only (docs/multi-gym-plan.md, MG-01): every gym, add one, rename, archive or restore. */
export default function GymsPage() {
  const { t } = useTranslation();
  const gyms = useGyms();
  return (
    <Page title={t('gyms.title')}>
      <div className={styles.page}>
        <CreateGym />
        <section aria-labelledby="gym-list">
          <h2 id="gym-list" className={styles.listTitle}>
            {t('gyms.list')}
          </h2>
          {gyms.isPending ? (
            <Loading />
          ) : gyms.data?.gyms.length ? (
            <ul className={styles.rows}>
              {gyms.data.gyms.map((g) => (
                <GymRow key={g.id} gym={g} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Building2} title={t('gyms.empty')} />
          )}
        </section>
        <p className={styles.hint}>{t('gyms.note')}</p>
      </div>
    </Page>
  );
}
