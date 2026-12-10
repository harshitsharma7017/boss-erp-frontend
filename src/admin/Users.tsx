import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { phoneSchema, type Role, type UserListItem } from '@contract';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import styles from './Users.module.css';

// Mirrors the API rules (the API enforces them): who the viewer may create or manage.
const MANAGES: Partial<Record<Role, Role[]>> = {
  owner: ['admin', 'trainer', 'member'],
  admin: ['trainer', 'member'],
};

interface Reveal {
  email: string;
  password: string;
}

export function Users() {
  const { t } = useTranslation();
  const { user: viewer } = useAuth();
  const queryClient = useQueryClient();
  const manageable = (viewer && MANAGES[viewer.role]) || [];

  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [role, setRole] = useState<Role>(manageable[manageable.length - 1] ?? 'member');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  // The temporary password lives only in this state: shown once, gone on dismiss or reload.
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [copied, setCopied] = useState(false);

  const list = useQuery({
    queryKey: ['users'],
    queryFn: () => api<{ users: UserListItem[] }>('/users'),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['users'] });

  const create = useMutation({
    mutationFn: () =>
      api<{ user: UserListItem; temporaryPassword: string }>('/users', {
        method: 'POST',
        body: {
          email: email.trim(),
          firstName: firstName.trim(),
          role,
          ...(phone ? { phone: `+91${phone}` } : {}),
        },
      }),
    onSuccess: ({ user, temporaryPassword }) => {
      setReveal({ email: user.email, password: temporaryPassword });
      setCopied(false);
      setEmail('');
      setFirstName('');
      setPhone('');
      setError(null);
      void refresh();
    },
    onError: (err) =>
      setError(
        err instanceof ApiError && err.status === 409 ? t('users.exists') : t('common.retry'),
      ),
  });

  const reset = useMutation({
    mutationFn: (u: UserListItem) =>
      api<{ temporaryPassword: string }>(`/users/${u.id}/reset-password`, { method: 'POST' }).then(
        (r) => ({ email: u.email, password: r.temporaryPassword }),
      ),
    onSuccess: (r) => {
      setReveal(r);
      setCopied(false);
      void refresh();
    },
    onError: () => setError(t('common.retry')),
  });

  const setStatus = useMutation({
    mutationFn: ({ u, action }: { u: UserListItem; action: 'suspend' | 'activate' }) =>
      api(`/users/${u.id}/${action}`, { method: 'POST' }),
    onSuccess: () => void refresh(),
    onError: () => setError(t('common.retry')),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (phone && !phoneSchema.safeParse(`+91${phone}`).success)
      return setError(t('users.invalidPhone'));
    setError(null);
    create.mutate();
  }

  async function copy() {
    if (!reveal) return;
    await navigator.clipboard.writeText(reveal.password);
    setCopied(true);
  }

  return (
    <div className={styles.page}>
      <h1>{t('nav.users')}</h1>

      {reveal && (
        <section className={styles.reveal} role="status" aria-label={t('users.tempTitle')}>
          <h2>{t('users.tempTitle')}</h2>
          <p>{t('users.tempFor', { email: reveal.email })}</p>
          <code className={styles.code}>{reveal.password}</code>
          <p className={styles.note}>{t('users.tempNote')}</p>
          <div className={styles.row}>
            <button type="button" className={styles.button} onClick={() => void copy()}>
              {copied ? t('users.copied') : t('users.copy')}
            </button>
            <button type="button" className={styles.secondary} onClick={() => setReveal(null)}>
              {t('users.done')}
            </button>
          </div>
        </section>
      )}

      <form onSubmit={onSubmit} className={styles.form} aria-label={t('users.add')}>
        <h2>{t('users.add')}</h2>
        <label htmlFor="u-email">{t('login.email')}</label>
        <input
          id="u-email"
          className={styles.input}
          type="email"
          autoComplete="off"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="u-name">{t('users.firstName')}</label>
        <input
          id="u-name"
          className={styles.input}
          autoComplete="off"
          required
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
        />
        <label htmlFor="u-role">{t('users.role')}</label>
        <select
          id="u-role"
          className={styles.input}
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
        >
          {manageable.map((r) => (
            <option key={r} value={r}>
              {t(`users.roles.${r}`)}
            </option>
          ))}
        </select>
        <label htmlFor="u-phone">{t('users.phone')}</label>
        <input
          id="u-phone"
          className={styles.input}
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          placeholder="9XXXXXXXXX"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
        />
        <button type="submit" className={styles.button} disabled={create.isPending}>
          {t('users.create')}
        </button>
      </form>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {list.isError && <p role="alert">{t('common.retry')}</p>}
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>{t('users.firstName')}</th>
              <th>{t('login.email')}</th>
              <th>{t('users.role')}</th>
              <th>{t('users.status')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data?.users.map((u) => {
              const canManage = manageable.includes(u.role);
              return (
                <tr key={u.id}>
                  <td>{u.firstName}</td>
                  <td>{u.email}</td>
                  <td>{t(`users.roles.${u.role}`)}</td>
                  <td>
                    {t(`users.statuses.${u.status}`)}
                    {u.mustChangePassword ? ` (${t('users.mustChange')})` : ''}
                  </td>
                  <td className={styles.actions}>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          className={styles.secondary}
                          onClick={() => reset.mutate(u)}
                        >
                          {t('users.reset')}
                        </button>
                        <button
                          type="button"
                          className={styles.secondary}
                          onClick={() =>
                            setStatus.mutate({
                              u,
                              action: u.status === 'active' ? 'suspend' : 'activate',
                            })
                          }
                        >
                          {u.status === 'active' ? t('users.suspend') : t('users.activate')}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
