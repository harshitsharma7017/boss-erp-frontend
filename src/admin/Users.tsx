import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UserPlus, Users as UsersIcon } from 'lucide-react';
import {
  ALL_GYMS,
  phoneSchema,
  type CreateMemberResponse,
  type CreateMemberWithMembership,
  type Role,
  type UserListItem,
} from '@contract';
import { Sheet } from '../components/Sheet';
import { Page } from '../components/ui/Page';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  LinkButton,
  SearchInput,
  SelectField,
  Table,
  Tabs,
} from '../components/ui/ui';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatPhone } from '../lib/phone';
import { formatHours, thisWeekStart, todayIst } from '../lib/dates';
import { useShiftName } from '../lib/shiftCatalog';
import { useMediaQuery } from '../lib/useMediaQuery';
import { useRosterWeek } from './roster/rosterQueries';
import { financeErrorCode, financeErrorMessage } from './finance/financeErrors';
import { FINANCE_KEY } from './finance/financeQueries';
import { NewMemberMembership, type NewMembershipHandle } from './finance/NewMemberMembership';
import { MemberDetailsSheet } from './users/MemberDetailsSheet';
import { TempPasswordReveal } from './users/TempPasswordReveal';
import styles from './Users.module.css';
import { MoveGymSheet } from './gyms/MoveGymSheet';
import { useGyms } from './gyms/gymQueries';
import { gymChoice } from '../lib/gymChoice';

// Mirrors the API rules (the API enforces them): who the viewer may create or manage.
const MANAGES: Partial<Record<Role, Role[]>> = {
  owner: ['admin', 'trainer', 'member'],
  admin: ['trainer', 'member'],
};

const ROLE_TABS = ['owner', 'admin', 'trainer', 'member'] as const;
type RoleTab = Role | 'all';

interface Reveal {
  email: string;
  password: string;
}

type PlainCreate = { user: UserListItem; temporaryPassword: string };

/** A form mistake found before sending: an i18n key (and its values) to show as the error. */
class FormProblem extends Error {
  constructor(
    readonly key: string,
    readonly values?: Record<string, string>,
  ) {
    super(key);
  }
}

export function Users() {
  const { t, i18n } = useTranslation();
  const { user: viewer } = useAuth();
  const queryClient = useQueryClient();
  const manageable = (viewer && MANAGES[viewer.role]) || [];
  const phoneView = useMediaQuery('(max-width: 767px)');
  const [addOpen, setAddOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [params, setParams] = useSearchParams();
  const rawRole = params.get('role');
  const roleFilter: RoleTab = ROLE_TABS.find((r) => r === rawRole) ?? 'all';
  const selectTab = (tab: RoleTab) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (tab === 'all') n.delete('role');
        else n.set('role', tab);
        return n;
      },
      { replace: true },
    );
  const [statusFilter, setStatusFilter] = useState<'active' | 'suspended' | 'all'>('all');
  // Today's shift and weekly hours come from the roster API (trainers only); the table works without it.
  const roster = useRosterWeek(thisWeekStart());

  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [pickedRole, setRole] = useState<Role | null>(null);
  // The form defaults to the selected tab's role when the viewer may create it.
  const role: Role =
    pickedRole && manageable.includes(pickedRole)
      ? pickedRole
      : roleFilter !== 'all' && manageable.includes(roleFilter)
        ? roleFilter
        : (manageable[manageable.length - 1] ?? 'member');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [moveId, setMoveId] = useState<string | null>(null);
  // Owner, several gyms, one gym chosen in the switcher: people can be moved between gyms.
  const gyms = useGyms(viewer?.role === 'owner');
  const canMove =
    viewer?.role === 'owner' &&
    (gyms.data?.gyms.filter((g) => g.active).length ?? 0) > 1 &&
    gymChoice() !== ALL_GYMS;
  const [error, setError] = useState<string | null>(null);
  // The temporary password lives only in this state: shown once, gone on dismiss or reload.
  const [reveal, setReveal] = useState<Reveal | null>(null);
  // Set when a membership was started with the member: a link to the member, and any warning.
  const [started, setStarted] = useState<{
    id: string;
    name: string;
    overLimit: string | null;
  } | null>(null);
  // The membership section of the sheet (members only) hands its request bodies over through this.
  const membership = useRef<NewMembershipHandle>(null);

  // ?add=trainer (the Add trainer prompts) or ?add=member opens the sheet with that role chosen.
  const addParam = params.get('add');
  const wanted = (['trainer', 'member', 'admin'] as const).find((r) => r === addParam);
  const [seenAdd, setSeenAdd] = useState<string | null>(null);
  if (wanted && wanted !== seenAdd && manageable.includes(wanted)) {
    setSeenAdd(wanted);
    setRole(wanted);
    setAddOpen(true);
  }
  useEffect(() => {
    if (!addParam) return;
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.delete('add');
        return n;
      },
      { replace: true },
    );
  }, [addParam, setParams]);

  const list = useQuery({
    queryKey: ['users'],
    queryFn: () => api<{ users: UserListItem[] }>('/users'),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['users'] });

  const create = useMutation({
    mutationFn: async (): Promise<CreateMemberResponse | PlainCreate> => {
      const user = {
        email: email.trim(),
        firstName: firstName.trim(),
        phone: `+91${phone}`,
        gender,
        dateOfBirth: dob,
      };
      const built = role === 'member' ? membership.current?.build() : null;
      if (built && 'error' in built) throw new FormProblem(built.error, built.values);
      if (built) {
        // A mode was chosen: one atomic step (member, membership and the first payment).
        const body = {
          user,
          membership: built.membership,
          ...(built.payment ? { payment: built.payment } : {}),
        } as CreateMemberWithMembership;
        return api<CreateMemberResponse>('/admin/members', { method: 'POST', body });
      }
      return api<PlainCreate>('/users', {
        method: 'POST',
        body: {
          email: user.email,
          firstName: user.firstName,
          role,
          phone: user.phone,
          ...(role === 'member' ? { gender, dateOfBirth: dob } : {}),
        },
      });
    },
    onSuccess: (res) => {
      const { user, temporaryPassword } = res;
      setReveal({ email: user.email, password: temporaryPassword });
      const made = 'warnings' in res && res.membership ? res : null;
      setStarted(
        made
          ? {
              id: user.id,
              name: user.firstName,
              overLimit: made.warnings.includes('trainer_over_limit')
                ? (made.membership?.trainer?.firstName ?? '')
                : null,
            }
          : null,
      );
      setEmail('');
      setFirstName('');
      setPhone('');
      setGender('');
      setDob('');
      setError(null);
      setAddOpen(false);
      void refresh();
      if (made) void queryClient.invalidateQueries({ queryKey: FINANCE_KEY });
    },
    onError: (err) =>
      setError(
        err instanceof FormProblem
          ? t(err.key, err.values ?? {})
          : err instanceof ApiError &&
              financeErrorCode(err) &&
              financeErrorCode(err) !== 'contact_in_use'
            ? financeErrorMessage(t, err, i18n.language)
            : err instanceof ApiError && err.status === 409
              ? t('users.exists')
              : t('common.retry'),
      ),
  });

  const reset = useMutation({
    mutationFn: (u: UserListItem) =>
      api<{ temporaryPassword: string }>(`/users/${u.id}/reset-password`, { method: 'POST' }).then(
        (r) => ({ email: u.email, password: r.temporaryPassword }),
      ),
    onSuccess: (r) => {
      setReveal(r);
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

  const users = list.data?.users ?? [];
  const countOf = (r: Role) => users.filter((u) => u.role === r).length;
  const tabItems = [
    { id: 'all' as RoleTab, label: t('users.tabAll'), count: users.length },
    ...ROLE_TABS.filter((r) => countOf(r) > 0).map((r) => ({
      id: r as RoleTab,
      label: t(`users.tabs.${r}`),
      count: countOf(r),
    })),
  ];
  // A deep link to a role the viewer cannot see (or that has no users) shows All.
  const activeTab: RoleTab = tabItems.some((i) => i.id === roleFilter) ? roleFilter : 'all';
  const q = search.trim().toLowerCase();
  const visible = users.filter(
    (u) =>
      (!q || u.firstName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
      (activeTab === 'all' || u.role === activeTab) &&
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
  const filtered = q !== '' || activeTab !== 'all' || statusFilter !== 'all';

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
        {u.memberDetails && (
          <Button
            size="sm"
            aria-label={t('users.memberDetails.title', { name: u.firstName })}
            onClick={() => setDetailsId(u.id)}
          >
            {t('users.memberDetails.action')}
          </Button>
        )}
        {u.role === 'member' && (
          <LinkButton
            size="sm"
            to={`/admin/members/${u.id}`}
            aria-label={t('users.membershipOf', { name: u.firstName })}
          >
            {t('users.membership')}
          </LinkButton>
        )}
        <Button size="sm" onClick={() => reset.mutate(u)}>
          {t('users.reset')}
        </Button>
        {canMove && u.role !== 'owner' && (
          <Button
            size="sm"
            aria-label={t('gyms.moveTitle', { name: u.firstName })}
            onClick={() => setMoveId(u.id)}
          >
            {t('gyms.move')}
          </Button>
        )}
        <Button
          size="sm"
          className={u.status === 'active' ? styles.suspend : undefined}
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
      title={t('nav.staffDirectory')}

      actions={
        <Button
          variant="primary"
          icon={UserPlus}
          compact
          onClick={() => {
            setRole(null);
            setAddOpen(true);
          }}
        >
          {t('users.add')}
        </Button>
      }
    >
      {reveal && (
        <TempPasswordReveal
          key={reveal.password}
          email={reveal.email}
          password={reveal.password}
          onDone={() => setReveal(null)}
        />
      )}

      {started && (
        <p role="status" className={styles.note}>
          {t('users.membershipStarted', { name: started.name })}{' '}
          <Link to={`/admin/members/${started.id}`}>{t('users.openMembership')}</Link>
          {started.overLimit !== null && (
            <>
              {' '}
              {t('membership.warnings.trainer_over_limit', { name: started.overLimit })}{' '}
              <Link to="/admin/users?add=trainer">{t('trainers.addTrainer')}</Link>
            </>
          )}
        </p>
      )}

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title={t('users.add')} tall>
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
          {role === 'member' && (
            <>
              <label htmlFor="u-gender">{t('users.memberDetails.gender')}</label>
              <select
                id="u-gender"
                className={styles.input}
                required
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="">{t('buddy.form.genderPick')}</option>
                {(['female', 'male', 'other'] as const).map((g) => (
                  <option key={g} value={g}>
                    {t(`buddy.gender.${g}`)}
                  </option>
                ))}
              </select>
              <label htmlFor="u-dob">{t('users.memberDetails.dob')}</label>
              <input
                id="u-dob"
                type="date"
                className={styles.input}
                required
                max={todayIst()}
                value={dob}
                aria-describedby="u-dob-hint"
                onChange={(e) => setDob(e.target.value)}
              />
              <p id="u-dob-hint" className={styles.note}>
                {t('users.memberDetails.createHint')}
              </p>
              <NewMemberMembership ref={membership} />
            </>
          )}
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
      <MemberDetailsSheet
        user={users.find((u) => u.id === detailsId) ?? null}
        onClose={() => setDetailsId(null)}
      />
      <MoveGymSheet
        user={users.find((u) => u.id === moveId) ?? null}
        onClose={() => setMoveId(null)}
        onMoved={() => void refresh()}
      />
      {error && !addOpen && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {list.data && (
        <Tabs<RoleTab>
          label={t('users.tabsLabel')}
          idPrefix="users"
          scroll
          items={tabItems}
          value={activeTab}
          onChange={selectTab}
        />
      )}

      <Card className={styles.filters}>
        <SearchInput
          label={t('users.search')}
          placeholder={t('users.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
            selectTab('all');
            setStatusFilter('all');
          }}
        >
          {t('users.resetFilters')}
        </Button>
      </Card>

      <div
        id="users-panel"
        role="tabpanel"
        aria-labelledby={`users-tab-${activeTab}`}
        className={styles.panel}
      >
        {list.isError && <p role="alert">{t('common.retry')}</p>}
        {list.data && visible.length === 0 && (
          <Card>
            <EmptyState
              icon={UsersIcon}
              title={
                q === '' && statusFilter === 'all' ? t(`users.empty.${activeTab}`) : t('users.none')
              }
            />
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
      </div>
    </Page>
  );
}
