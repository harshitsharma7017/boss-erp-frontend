import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus } from 'lucide-react';
import type { BatchDto, Catalog, ModeDto, OfferDto, PlanDto } from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { Button, Card, EmptyState, Table, Tabs } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { formatDate } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import { ActiveBadge } from './ActiveBadge';
import { BatchSheet } from './BatchSheet';
import { ModeSheet } from './ModeSheet';
import { OfferSheet } from './OfferSheet';
import { PlanSheet } from './PlanSheet';
import { useCatalog } from './financeQueries';
import styles from './Finance.module.css';

const TABS = ['plans', 'modes', 'batches', 'offers'] as const;
type CatalogTab = (typeof TABS)[number];

type Editing =
  | { tab: 'plans'; row: PlanDto | null }
  | { tab: 'modes'; row: ModeDto | null }
  | { tab: 'batches'; row: BatchDto | null }
  | { tab: 'offers'; row: OfferDto | null };

/** Owner and admin: modes, plans, batches and offers. Only the owner edits; admin reads. */
export function CatalogPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const [params, setParams] = useSearchParams();
  const tab: CatalogTab = TABS.find((x) => x === params.get('tab')) ?? 'plans';
  const [editing, setEditing] = useState<Editing | null>(null);
  const catalog = useCatalog();
  const lang = i18n.language;
  const data: Catalog | undefined = catalog.data;
  const modeName = (id: string) => data?.modes.find((m) => m.id === id)?.name ?? '';
  const planName = (id: string | null) => data?.plans.find((p) => p.id === id)?.name ?? '–';
  const batchName = (id: string | null) => data?.batches.find((b) => b.id === id)?.name ?? '–';
  const firstActiveMode = data?.modes.find((m) => m.active)?.id ?? data?.modes[0]?.id ?? '';

  const edit = (row: PlanDto | ModeDto | BatchDto | OfferDto, name: string) => (
    <Button
      size="sm"
      icon={Pencil}
      aria-label={t('catalog.editRow', { name })}
      onClick={() => setEditing({ tab, row } as Editing)}
    >
      {t('catalog.edit')}
    </Button>
  );

  const dayText = (days: number[]) =>
    days.length === 7
      ? t('catalog.everyDay')
      : [...days]
          .sort()
          .map((d) => t(`catalog.days.${d}`))
          .join(', ');

  const offerValue = (o: OfferDto) =>
    o.kind === 'percent'
      ? t('catalog.offer.percentOff', { value: o.value })
      : t('catalog.offer.flatOff', { value: formatInr(o.value, lang) });

  const head = (...keys: string[]) => (
    <thead>
      <tr>
        {keys.map((k) => (
          <th key={k} scope="col">
            {k ? (
              t(`catalog.columns.${k}`)
            ) : (
              <span className="sr-only">{t('catalog.columns.actions')}</span>
            )}
          </th>
        ))}
      </tr>
    </thead>
  );
  const actionCell = (row: PlanDto | ModeDto | BatchDto | OfferDto, name: string) =>
    isOwner ? <td>{edit(row, name)}</td> : null;
  const ownerHead = (keys: string[]) => head(...keys, ...(isOwner ? [''] : []));

  return (
    <Page
      title={t('catalog.title')}
      actions={
        isOwner && data ? (
          <Button
            variant="primary"
            icon={Plus}
            compact
            onClick={() => setEditing({ tab, row: null } as Editing)}
          >
            {t(`catalog.addTab.${tab}`)}
          </Button>
        ) : undefined
      }
    >
      <Tabs<CatalogTab>
        label={t('catalog.tabs.label')}
        idPrefix="catalog"
        scroll
        items={TABS.map((id) => ({ id, label: t(`catalog.tabs.${id}`) }))}
        value={tab}
        onChange={(id) =>
          setParams(
            (p) => {
              const n = new URLSearchParams(p);
              if (id === 'plans') n.delete('tab');
              else n.set('tab', id);
              return n;
            },
            { replace: true },
          )
        }
      />
      {!isOwner && <p className={styles.hint}>{t('catalog.readOnly')}</p>}
      <div
        id="catalog-panel"
        role="tabpanel"
        aria-labelledby={`catalog-tab-${tab}`}
        className={styles.panel}
      >
        {catalog.isPending && <Loading />}
        {catalog.isError && (
          <Card className={`${styles.alert} ${styles.filters}`}>
            <p role="alert">{t('finance.loadError')}</p>
            <Button onClick={() => void catalog.refetch()}>{t('common.retry')}</Button>
          </Card>
        )}
        {data && data[tab].length === 0 && (
          <Card>
            <EmptyState title={t(`catalog.empty.${tab}`)} />
          </Card>
        )}
        {data && tab === 'plans' && data.plans.length > 0 && (
          <Card>
            <Table label={t('catalog.tabs.plans')} stack>
              {ownerHead(['name', 'mode', 'duration', 'fee', 'status'])}
              <tbody>
                {data.plans.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.name}</th>
                    <td>{modeName(p.modeId)}</td>
                    <td>{t('catalog.months', { count: p.durationMonths })}</td>
                    <td className={styles.num}>{formatInr(p.feePaise, lang)}</td>
                    <td>
                      <ActiveBadge active={p.active} />
                    </td>
                    {actionCell(p, p.name)}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
        {data && tab === 'modes' && data.modes.length > 0 && (
          <Card>
            <Table label={t('catalog.tabs.modes')} stack>
              {ownerHead(['name', 'defaultPlan', 'defaultBatch', 'fee', 'status'])}
              <tbody>
                {data.modes.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.name}</th>
                    <td>{planName(m.defaultPlanId)}</td>
                    <td>{batchName(m.defaultBatchId)}</td>
                    <td className={styles.num}>
                      {m.preset ? formatInr(m.preset.feePaise, lang) : '–'}
                    </td>
                    <td>
                      <ActiveBadge active={m.active} />
                    </td>
                    {actionCell(m, m.name)}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
        {data && tab === 'batches' && data.batches.length > 0 && (
          <Card>
            <Table label={t('catalog.tabs.batches')} stack>
              {ownerHead(['name', 'mode', 'schedule', 'trainer', 'enrolled', 'status'])}
              <tbody>
                {data.batches.map((b) => (
                  <tr key={b.id}>
                    <th scope="row">{b.name}</th>
                    <td>{modeName(b.modeId)}</td>
                    <td>
                      {dayText(b.days)} · {b.startTime}–{b.endTime}
                    </td>
                    <td>{b.trainer?.firstName ?? t('membership.noTrainer')}</td>
                    <td className={styles.num}>
                      {t('catalog.enrolledOf', { enrolled: b.enrolled, capacity: b.capacity })}
                    </td>
                    <td>
                      <ActiveBadge active={b.active} />
                    </td>
                    {actionCell(b, b.name)}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
        {data && tab === 'offers' && data.offers.length > 0 && (
          <Card>
            <Table label={t('catalog.tabs.offers')} stack>
              {ownerHead(['name', 'discount', 'window', 'plans', 'status'])}
              <tbody>
                {data.offers.map((o) => (
                  <tr key={o.id}>
                    <th scope="row">{o.name}</th>
                    <td className={styles.num}>{offerValue(o)}</td>
                    <td>
                      {formatDate(o.validFrom, lang)} – {formatDate(o.validTo, lang)}
                    </td>
                    <td>
                      {o.planIds.length === 0
                        ? t('catalog.offer.allPlans')
                        : o.planIds.map((id) => planName(id)).join(', ')}
                    </td>
                    <td>
                      <ActiveBadge active={o.active} />
                    </td>
                    {actionCell(o, o.name)}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )}
      </div>

      {data && editing?.tab === 'modes' && (
        <ModeSheet
          mode={editing.row}
          plans={data.plans}
          batches={data.batches}
          onClose={() => setEditing(null)}
        />
      )}
      {data && editing?.tab === 'plans' && (
        <PlanSheet
          plan={editing.row}
          modes={data.modes}
          defaultModeId={firstActiveMode}
          onClose={() => setEditing(null)}
        />
      )}
      {data && editing?.tab === 'batches' && (
        <BatchSheet
          batch={editing.row}
          modes={data.modes}
          defaultModeId={firstActiveMode}
          onClose={() => setEditing(null)}
        />
      )}
      {data && editing?.tab === 'offers' && (
        <OfferSheet
          offer={editing.row}
          plans={data.plans}
          modes={data.modes}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
