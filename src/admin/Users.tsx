import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UserPlus, Users as UsersIcon } from 'lucide-react';
import { phoneSchema, type Role, type UserListItem } from '@contract';
import { Sheet } from '../components/Sheet';
import { Page } from '../components/ui/Page';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  SearchInput,
  SelectField,
  Table,
} from '../components/ui/ui';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatPhone } from '../lib/phone';
import { formatHours, thisWeekStart, todayIst } from '../lib/dates';
import { useShiftName } from '../lib/shiftCatalog';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useRosterWeek } from './roster/rosterQueries';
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
  const phoneView = useMediaQuery('(max-width: 767px)');
  const [addOpen, setAddOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'suspended' | 'all'>('all');
  // Today's shift and weekly hours come from the roster API (trainers only); the table works without it.
  const roster = useRosterWeek(thisWeekStart());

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
          phone: `+91${phone}`,
        },
      }),
    onSuccess: ({ user, temporaryPassword }) => {
      setReveal({ email: user.email, password: temporaryPassword });
      setCopied(false);
      setEmail('');
      setFirstName('');
      setPhone('');
      setError(null);
      setAddOpen(false);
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
    if (!phoneSchema.safeParse(`+91${phone}`).success) return setError(t('users.invalidPhone'));
    setError(null);
    create.mutate();
  }

  async function copy() {
    if (!reveal) return;
    await navigator.clipboard.writeText(reveal.password);
    setCopied(true);
  }

  const users = list.data?.users ?? [];
  const q = search.trim().toLowerCase();
  const visible = users.filter(
    (u) =>
      (!q || u.firstName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
      (roleFilter === 'all' || u.role === roleFilter) &&
      (statusFilter === 'all' || u.status === statusFilter),
  );
  const shiftName = useShiftName();
  const today = todayIst();
  const shiftOf = (u: UserListItem) =>
    roster.data?.entries.find((e) => e.trainerId === u.id && e.date === today)?.shiftCode;
  const hoursOf = (u: UserListItem) => {
    const w = roster.data?.trainers.find((x) => x.trainerId === u.id);
    return w ? t('roster.hoursValue', { hours: formatHours(w.minutes) }) : null;
  };
  const filtered = q !== '' || roleFilter !== 'all' || statusFilter !== 'all';
  const active = users.filter((u) => u.status === 'active').length;

  const roleBadge = (u: UserListItem) => (
    <Badge tone={u.role === 'owner' || u.role === 'admin' ? 'dark' : 'neutral'}>
      {t(`users.roles.${u.role}`)}
    </Badge>
  );
  const statusBadge = (u: UserListItem) => (
    <Badge tone={u.status === 'active' ? 'success' : 'critical'} dot>
      {t(`users.statuses.${u.status}`)}
      {u.mustChangePassword ? ` (${t('users.mustChange')})` : ''}
    </Badge>
  );
  const actions = (u: UserListItem) =>
    manageable.includes(u.role) && (
      <>
        <Button size="sm" onClick={() => reset.mutate(u)}>
          {t('users.reset')}
        </Button>
        <Button
          size="sm"
          variant={u.status === 'active' ? 'danger' : 'secondary'}
          onClick={() =>
            setStatus.mutate({ u, action: u.status === 'active' ? 'suspend' : 'activate' })
          }
        >
          {u.status === 'active' ? t('users.suspend') : t('users.activate')}
        </Button>
      </>
    );
  const phoneLink = (u: UserListItem) =>
    u.phone ? <a href={`tel:${u.phone}`}>{formatPhone(u.phone)}</a> : '–';
  const person = (u: UserListItem) => (
    <span className={styles.person}>
      <Avatar name={u.firstName} large />
      <span className={styles.personText}>
        <strong>{u.firstName}</strong>
        <span className={styles.email}>{u.email}</span>
      </span>
    </span>
  );

  return (
    <Page
      icon={UsersIcon}
      title={t('nav.staffDirectory')}
      subtitle={t('users.subtitle', { count: active })}
      actions={
        <Button variant="primary" icon={UserPlus} compact onClick={() => setAddOpen(true)}>
          {t('users.add')}
        </Button>
      }
    >
      {reveal && (
        <section className={styles.reveal} role="status" aria-label={t('users.tempTitle')}>
          <h2>{t('users.tempTitle')}</h2>
          <p>{t('users.tempFor', { email: reveal.email })}</p>
          <code className={styles.code}>{reveal.password}</code>
          <p className={styles.note}>{t('users.tempNote')}</p>
          <div className={styles.row}>
            <Button variant="primary" onClick={() => void copy()}>
              {copied ? t('users.copied') : t('users.copy')}
            </Button>
            <Button onClick={() => setReveal(null)}>{t('users.done')}</Button>
          </div>
        </section>
      )}

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title={t('users.add')}>
        <form onSubmit={onSubmit} className={styles.form} aria-label={t('users.add')}>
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
            required
            placeholder="9XXXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          />
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.row}>
            <Button type="submit" variant="primary" disabled={create.isPending}>
              {t('users.create')}
            </Button>
            <Button onClick={() => setAddOpen(false)}>{t('requests.admin.cancel')}</Button>
          </div>
        </form>
      </Sheet>
      {error && !addOpen && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <Card className={styles.filters}>
        <SearchInput
          label={t('users.search')}
          placeholder={t('users.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <SelectField
          label={t('users.filterRole')}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as Role | 'all')}
        >
          <option value="all">{t('users.allRoles')}</option>
          {(['owner', 'admin', 'trainer', 'member'] as const).map((r) => (
            <option key={r} value={r}>
              {t(`users.roles.${r}`)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('users.filterStatus')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'active' | 'suspended' | 'all')}
        >
          <option value="all">{t('users.allStatuses')}</option>
          <option value="active">{t('users.statuses.active')}</option>
          <option value="suspended">{t('users.statuses.suspended')}</option>
        </SelectField>
        <Button
          size="sm"
          disabled={!filtered}
          onClick={() => {
            setSearch('');
            setRoleFilter('all');
            setStatusFilter('all');
          }}
        >
          {t('users.resetFilters')}
        </Button>
      </Card>

      {list.isError && <p role="alert">{t('common.retry')}</p>}
      {list.data && visible.length === 0 && (
        <Card>
          <EmptyState icon={UsersIcon} title={t('users.none')} />
        </Card>
      )}
      {visible.length > 0 && !phoneView && (
        <Card>
          <Table label={t('nav.staffDirectory')}>
            <thead>
              <tr>
                <th scope="col">{t('users.member')}</th>
                <th scope="col">{t('users.role')}</th>
                <th scope="col">{t('users.phoneShort')}</th>
                <th scope="col">{t('users.shiftToday')}</th>
                <th scope="col">{t('users.weeklyHours')}</th>
                <th scope="col">{t('users.status')}</th>
                <th scope="col">
                  <span className="sr-only">{t('users.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((u) => (
                <tr key={u.id}>
                  <th scope="row">{person(u)}</th>
                  <td>{roleBadge(u)}</td>
                  <td className="mono">{phoneLink(u)}</td>
                  <td>{shiftOf(u) ? shiftName(shiftOf(u)!) : '–'}</td>
                  <td className="mono">{hoursOf(u) ?? '–'}</td>
                  <td>{statusBadge(u)}</td>
                  <td>
                    <span className={styles.actions}>{actions(u)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      {visible.length > 0 && phoneView && (
        <ul className={styles.cards}>
          {visible.map((u) => (
            <Card as="li" key={u.id} className={styles.personCard}>
              <div className={styles.cardTop}>
                {person(u)}
                {statusBadge(u)}
              </div>
              <div className={styles.cardMeta}>
                {roleBadge(u)}
                {u.phone && <span className="mono">{phoneLink(u)}</span>}
                <span className="mono">
                  {[shiftOf(u) ? shiftName(shiftOf(u)!) : null, hoursOf(u)]
                    .filter(Boolean)
                    .join(' • ')}
                </span>
              </div>
              <div className={styles.cardActions}>{actions(u)}</div>
            </Card>
          ))}
        </ul>
      )}
    </Page>
  );
}
