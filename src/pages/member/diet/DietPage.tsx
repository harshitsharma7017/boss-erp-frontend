import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Info, Plus, SlidersHorizontal } from 'lucide-react';
import { MEAL_SLOTS, type Meal, type MealSlot } from '@contract';
import { Button } from '../../../components/ui/ui';
import { Page } from '../../../components/ui/Page';
import { useOnline } from '../../../lib/useOnline';
import { LoadError } from '../buddy/QueryState';
import { AddMealSheet } from './AddMealSheet';
import { DateSwitcher } from './DateSwitcher';
import { DaySummary } from './DaySummary';
import { DietSettingsSheet } from './DietSettingsSheet';
import { MealSheet } from './MealSheet';
import { SlotSection } from './SlotSection';
import { useDietDay } from './dietQueries';
import { photoBlock } from './dietUi';
import styles from './Diet.module.css';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** The member's food diary: a day at a time, by meal slot, with the totals against the goals. */
export default function DietPage() {
  const { t } = useTranslation();
  const online = useOnline();
  const [params, setParams] = useSearchParams();
  const raw = params.get('date');
  const date = raw && ISO.test(raw) ? raw : undefined;
  const query = useDietDay(date);
  const day = query.data;
  const [adding, setAdding] = useState<{ slot?: MealSlot } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);

  const canAdd = !!day?.editable && online;
  const actions = (
    <>
      {day?.editable && (
        <Button icon={Plus} compact disabled={!canAdd} onClick={() => setAdding({})}>
          {t('diet.add.title')}
        </Button>
      )}
      <Button icon={SlidersHorizontal} compact disabled={!day} onClick={() => setSettings(true)}>
        {t('diet.openSettings')}
      </Button>
    </>
  );

  const setDate = (d: string) =>
    setParams(d === day?.today ? {} : { date: d }, { preventScrollReset: true });

  const meals = day?.meals ?? [];
  const open = meals.find((m: Meal) => m.id === openId);
  const hasEstimate = meals.some((m) => m.source === 'ai' || m.source === 'edited');
  const notice = day ? photoBlock(day.ai, t) : null;

  return (
    <Page title={t('diet.title')} actions={actions}>
      <div className={styles.page}>
        {query.isError && !day && (
          <LoadError message={t('diet.loadError')} onRetry={() => void query.refetch()} />
        )}
        {!day && !query.isError && (
          <div className={styles.skeleton} role="status" aria-label={t('app.loading')}>
            <span className={styles.skelDate} />
            <span className={styles.skelSummary} />
            <span className={styles.skelSlot} />
            <span className={styles.skelSlot} />
          </div>
        )}
        {day && (
          <div className={styles.layout}>
            <div className={styles.side}>
              <DateSwitcher date={day.date} today={day.today} onChange={setDate} />
              <DaySummary day={day} onChange={() => setSettings(true)} />
              {hasEstimate && (
                <p className={styles.footnote}>
                  <Info size={14} aria-hidden="true" />
                  {t('diet.footnote')}
                </p>
              )}
              {notice && (
                <p className={styles.quiet} role="note">
                  {notice}
                </p>
              )}
              {!online && (
                <p className={styles.quiet} role="status">
                  {t('diet.offline')}
                </p>
              )}
            </div>
            <div className={styles.main}>
              {!day.editable && <p className={styles.quiet}>{t('diet.locked')}</p>}
              {MEAL_SLOTS.map((slot) => (
                <SlotSection
                  key={slot}
                  slot={slot}
                  meals={meals.filter((m) => m.slot === slot)}
                  canAdd={!!day.editable}
                  addDisabled={!online}
                  onAdd={() => setAdding({ slot })}
                  onOpen={(m) => setOpenId(m.id)}
                />
              ))}
            </div>
          </div>
        )}
        {day && (
          <>
            <AddMealSheet
              open={!!adding}
              day={day}
              initialSlot={adding?.slot}
              onClose={() => setAdding(null)}
            />
            <MealSheet
              meal={open}
              today={day.today}
              editable={day.editable}
              onClose={() => setOpenId(null)}
            />
            <DietSettingsSheet open={settings} day={day} onClose={() => setSettings(false)} />
          </>
        )}
      </div>
    </Page>
  );
}
