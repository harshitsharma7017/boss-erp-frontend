import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { ROSTER_ENTRY_CODES, phoneSchema, type Role, type UserListItem } from '@contract';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Sheet } from '../components/Sheet';
import { StatusBadge } from '../components/StatusBadge';
import { ShiftLabel } from '../components/ShiftLabel';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { SearchInput, Select } from '../components/ui/Field';
import { PageBody, PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { DataTable, Td, Th, Tr } from '../components/ui/Table';
import { formatHours, thisWeekStart, todayIst } from '../lib/dates';
import { useBoard } from './attendance/attendanceQueries';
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

  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [role, setRole] = useState<Role>(manageable[manageable.length - 1] ?? 'member');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  // The temporary password lives only in this state: shown once, gone on dismiss or reload.
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [copied, setCopied] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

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
      setAddOpen(false);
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

  // Directory data: today's shift, weekly hours and attendance come from the roster and the board.
  const week = useRosterWeek(thisWeekStart());
  const board = useBoard(todayIst());
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'trainer' | 'member' | 'admin'>('all');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const trainerByName = (u: UserListItem) => {
    // The roster and board are keyed by trainer id; the users list uses the same ids.
    const w = week.data?.trainers.find((x) => x.trainerId === u.id);
    const entry = week.data?.entries.find((e) => e.trainerId === u.id && e.date === todayIst());
    const row = board.data?.rows.find((r) => r.trainerId === u.id);
    return { w, entry, row };
  };
  const attendanceOf = (row: NonNullable<ReturnType<typeof trainerByName>['row']> | undefined) => {
    const order = ['missed', 'late', 'on_time', 'not_yet'] as const;
    return order.find((s) => row?.segments.some((x) => x.status === s));
  };

  const users = (list.data?.users ?? []).filter((u) => {
    const q = query.trim().toLowerCase();
    if (q && !u.firstName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q))
      return false;
    if (
      roleFilter === 'admin'
        ? u.role !== 'admin' && u.role !== 'owner'
        : roleFilter !== 'all' && u.role !== roleFilter
    )
      return false;
    if (statusFilter !== 'all' && u.status !== statusFilter) return false;
    if (shiftFilter !== 'all' && trainerByName(u).entry?.shiftCode !== shiftFilter) return false;
    return true;
  });

  const addRole: Role | null =
    roleFilter === 'trainer' || roleFilter === 'member'
      ? roleFilter
      : roleFilter === 'admin' && manageable.includes('admin')
        ? 'admin'
        : null;
  const openAdd = () => {
    if (addRole) setRole(addRole);
    setAddOpen(true);
  };
  const addLabel = addRole ? t(`users.add_${addRole}`) : t('users.add');

  return (
    <>
      <PageHeader
        title={t('users.title')}
        subtitle={t('users.subtitle')}
        actions={
          manageable.length > 0 && (
            <Button variant="primary" icon={UserPlus} onClick={openAdd}>
              {addLabel}
            </Button>
          )
        }
      />
      <PageBody>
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
        {error && !addOpen && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        <div className={styles.toolbar}>
          <SearchInput
            label={t('users.search')}
            className={styles.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className={styles.filters}>
            <Select
              label={t('users.filter.role')}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
            >
              <option value="all">{t('users.filter.allRoles')}</option>
              <option value="trainer">{t('users.filter.trainers')}</option>
              <option value="member">{t('users.filter.members')}</option>
              <option value="admin">{t('users.filter.admins')}</option>
            </Select>
            <Select
              label={t('users.filter.shift')}
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
            >
              <option value="all">{t('users.filter.allShifts')}</option>
              {ROSTER_ENTRY_CODES.map((c) => (
                <option key={c} value={c}>
                  {t(`shift.${c}`)}
                </option>
              ))}
            </Select>
            <Select
              label={t('users.filter.status')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">{t('users.filter.allStatuses')}</option>
              <option value="active">{t('users.statuses.active')}</option>
              <option value="suspended">{t('users.statuses.suspended')}</option>
            </Select>
          </div>
        </div>

        {list.isPending && <Skeleton rows={4} height={52} />}
        {list.isError && (
          <ErrorState message={t('users.loadError')} onRetry={() => void list.refetch()} />
        )}
        {list.data && users.length === 0 && <EmptyState title={t('users.empty')} />}
        {users.length > 0 && (
          <DataTable aria-label={t('users.title')}>
            <thead>
              <tr>
                <Th>{t('users.firstName')}</Th>
                <Th>{t('login.email')}</Th>
                <Th>{t('users.col.shift')}</Th>
                <Th>{t('users.col.hours')}</Th>
                <Th>{t('users.col.attendance')}</Th>
                <Th>{t('users.status')}</Th>
                <Th>{t('users.col.actions')}</Th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const canManage = manageable.includes(u.role);
                const isTrainer = u.role === 'trainer';
                const { w, entry, row } = trainerByName(u);
                const att = attendanceOf(row);
                return (
                  <Tr key={u.id}>
                    <th scope="row" className={styles.nameCell}>
                      <span className={styles.person}>
                        <Avatar name={u.firstName} size={36} />
                        <span className={styles.personText}>
                          <span className={styles.personName}>{u.firstName}</span>
                          <span className={styles.personRole}>{t(`users.roles.${u.role}`)}</span>
                        </span>
                      </span>
                    </th>
                    <Td>{u.email}</Td>
                    <Td>
                      {isTrainer && entry ? (
                        <ShiftLabel code={entry.shiftCode} segments={entry.segments} />
                      ) : (
                        '–'
                      )}
                    </Td>
                    <Td className="mono">
                      {isTrainer && w
                        ? t('roster.hoursValue', { hours: formatHours(w.minutes) })
                        : '–'}
                    </Td>
                    <Td>{isTrainer && att ? <StatusBadge status={att} /> : '–'}</Td>
                    <Td>
                      <Badge tone={u.status === 'active' ? 'success' : 'error'} dot>
                        {t(`users.statuses.${u.status}`)}
                      </Badge>
                      {u.mustChangePassword && (
                        <span className={styles.note}>{t('users.mustChange')}</span>
                      )}
                    </Td>
                    <Td>
                      {canManage && (
                        <span className={styles.rowActions}>
                          <Button size="sm" onClick={() => reset.mutate(u)}>
                            {t('users.reset')}
                          </Button>
                          <Button
                            size="sm"
                            onClick={() =>
                              setStatus.mutate({
                                u,
                                action: u.status === 'active' ? 'suspend' : 'activate',
                              })
                            }
                          >
                            {u.status === 'active' ? t('users.suspend') : t('users.activate')}
                          </Button>
                        </span>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </DataTable>
        )}
      </PageBody>

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title={addLabel}>
        <form
          onSubmit={(e) => {
            onSubmit(e);
          }}
          className={styles.form}
          aria-label={t('users.add')}
        >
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
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <div className={styles.row}>
            <Button type="submit" variant="primary" disabled={create.isPending}>
              {t('users.create')}
            </Button>
            <Button onClick={() => setAddOpen(false)}>{t('roster.picker.cancel')}</Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
