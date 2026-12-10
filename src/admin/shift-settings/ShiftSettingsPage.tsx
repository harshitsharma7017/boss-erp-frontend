import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  COVER_BLOCKS,
  DAY_TYPES,
  type CoverBlock,
  type CoverRuleDto,
  type DayType,
  type RosterSettingsDto,
  type Segment,
  type ShiftTypeDto,
} from '@contract';
import { Clock } from 'lucide-react';
import { Loading } from '../../components/Loading';
import { Sheet } from '../../components/Sheet';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card } from '../../components/ui/ui';
import { TIME_OPTIONS, nextMonday, tomorrow } from '../../lib/dates';
import { durationText } from './duration';
import {
  useSettings,
  useShiftTypes,
  useUpdateSettings,
  useUpdateShiftType,
} from './shiftSettingsQueries';
import styles from './ShiftSettings.module.css';

function TimeSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select className={styles.input} value={value} onChange={(e) => onChange(e.target.value)}>
        {TIME_OPTIONS.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function SegmentFields({
  label,
  segment,
  onChange,
}: {
  label: string;
  segment: Segment;
  onChange: (s: Segment) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.segment} role="group" aria-label={label}>
      <TimeSelect
        label={`${label}: ${t('shiftSettings.start')}`}
        value={segment.start}
        onChange={(start) => onChange({ ...segment, start })}
      />
      <TimeSelect
        label={`${label}: ${t('shiftSettings.end')}`}
        value={segment.end}
        onChange={(end) => onChange({ ...segment, end })}
      />
    </div>
  );
}

function ShiftTypeCard({ type }: { type: ShiftTypeDto }) {
  const { t } = useTranslation();
  const update = useUpdateShiftType();
  const [name, setName] = useState(type.name);
  const [segments, setSegments] = useState<Segment[]>(type.segments);
  const [confirming, setConfirming] = useState(false);
  const [apply, setApply] = useState(false);
  const [applyFrom, setApplyFrom] = useState(nextMonday());
  const [message, setMessage] = useState<string | null>(null);

  const save = () => {
    setMessage(null);
    update.mutate(
      {
        code: type.code,
        segments,
        ...(name !== type.name ? { name } : {}),
        ...(apply ? { applyFrom } : {}),
      },
      {
        onSuccess: (r) => {
          setConfirming(false);
          setMessage(
            apply
              ? t('shiftSettings.updated', { count: r.updatedEntries })
              : t('shiftSettings.saved'),
          );
        },
      },
    );
  };

  return (
    <section className={styles.row} aria-label={type.name}>
      <label className={styles.nameField}>
        <span className={styles.colLabel}>{t('shiftSettings.name')}</span>
        <span className={styles.nameWrap}>
          <span className={`${styles.swatch} ${styles[type.code]}`} aria-hidden="true" />
          <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
        </span>
      </label>
      <span className={styles.category}>
        <span className={styles.colLabel}>{t('shiftSettings.category')}</span>
        <Badge>{t(`shift.${type.code}`)}</Badge>
      </span>
      <div className={styles.segments}>
        {segments.map((seg, i) => (
          <SegmentFields
            key={i}
            label={`${type.name} ${i + 1}`}
            segment={seg}
            onChange={(s) => setSegments((list) => list.map((x, j) => (j === i ? s : x)))}
          />
        ))}
      </div>
      <span className={styles.duration}>
        <span className={styles.colLabel}>{t('shiftSettings.duration')}</span>
        <span className="mono">{durationText(segments)}</span>
      </span>
      <span className={styles.rowAction}>
        <Button variant="dark" onClick={() => setConfirming(true)}>
          {t('shiftSettings.save')}
        </Button>
      </span>
      {message && (
        <p role="status" className={styles.status}>
          {message}
        </p>
      )}

      <Sheet open={confirming} onClose={() => setConfirming(false)} title={type.name}>
        <div className={styles.confirm}>
          <label className={styles.check}>
            <input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} />
            {t('shiftSettings.apply')}
          </label>
          <label className={styles.field}>
            <span>{t('shiftSettings.applyFrom')}</span>
            <input
              className={styles.input}
              type="date"
              min={tomorrow()}
              value={applyFrom}
              disabled={!apply}
              onChange={(e) => setApplyFrom(e.target.value)}
            />
          </label>
          <p className={styles.hint}>{t('shiftSettings.applyHint')}</p>
          {update.isError && (
            <p role="alert" className={styles.error}>
              {t('shiftSettings.error')}
            </p>
          )}
          <div className={styles.actions}>
            <Button variant="primary" onClick={save} disabled={update.isPending}>
              {t('shiftSettings.save')}
            </Button>
            <Button onClick={() => setConfirming(false)}>{t('roster.picker.cancel')}</Button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}

function SettingsForm({
  settings,
  coverRules,
}: {
  settings: RosterSettingsDto;
  coverRules: CoverRuleDto[];
}) {
  const { t } = useTranslation();
  const update = useUpdateSettings();
  const [blocks, setBlocks] = useState(settings.blocks);
  const [grace, setGrace] = useState(String(settings.graceMinutes));
  const [rules, setRules] = useState(coverRules);
  const [saved, setSaved] = useState(false);

  const required = (block: CoverBlock, dayType: DayType) =>
    rules.find((r) => r.block === block && r.dayType === dayType)?.requiredCount ?? 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    update.mutate(
      { blocks, graceMinutes: Number(grace), coverRules: rules },
      { onSuccess: () => setSaved(true) },
    );
  }

  return (
    <form onSubmit={submit} className={styles.form} aria-label={t('shiftSettings.blocks')}>
      <h2>{t('shiftSettings.blocks')}</h2>
      <p className={styles.hint}>{t('shiftSettings.blocksHint')}</p>
      {COVER_BLOCKS.map((b) => (
        <SegmentFields
          key={b}
          label={t(`roster.cover.${b}`)}
          segment={blocks[b]}
          onChange={(s) => setBlocks((cur) => ({ ...cur, [b]: s }))}
        />
      ))}
      <h2>{t('shiftSettings.coverRules')}</h2>
      <div className={styles.fields}>
        {COVER_BLOCKS.map((b) =>
          DAY_TYPES.map((d) => (
            <label key={`${b}-${d}`} className={styles.field}>
              <span>
                {t(`roster.cover.${b}`)},{' '}
                {t(d === 'SUNDAY' ? 'shiftSettings.sunday' : 'shiftSettings.weekday')}
              </span>
              <input
                className={styles.input}
                type="number"
                min={0}
                max={20}
                value={required(b, d)}
                onChange={(e) =>
                  setRules((cur) =>
                    cur.map((r) =>
                      r.block === b && r.dayType === d
                        ? { ...r, requiredCount: Number(e.target.value) }
                        : r,
                    ),
                  )
                }
              />
            </label>
          )),
        )}
        <label className={styles.field}>
          <span>{t('shiftSettings.grace')}</span>
          <input
            className={styles.input}
            type="number"
            min={0}
            max={60}
            value={grace}
            onChange={(e) => setGrace(e.target.value)}
          />
        </label>
      </div>
      {saved && <p role="status">{t('shiftSettings.saved')}</p>}
      {update.isError && (
        <p role="alert" className={styles.error}>
          {t('shiftSettings.error')}
        </p>
      )}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" disabled={update.isPending}>
          {t('shiftSettings.save')}
        </Button>
      </div>
    </form>
  );
}

/** A1 (owner only): shift types, block hours, cover rules and grace minutes. */
export function ShiftSettingsPage() {
  const { t } = useTranslation();
  const types = useShiftTypes();
  const settings = useSettings();
  const timed = types.data?.shiftTypes.filter((s) => s.segments.length > 0) ?? [];
  return (
    <Page icon={Clock} title={t('nav.shiftManagement')} subtitle={t('shiftSettings.subtitle')}>
      {(types.isError || settings.isError) && <p role="alert">{t('shiftSettings.loadError')}</p>}
      {(!types.data || !settings.data) && !types.isError && !settings.isError && <Loading />}
      {types.data && settings.data && (
        <>
          <section className={styles.summary} aria-label={t('shiftSettings.shiftTypes')}>
            {timed.map((s) => (
              <Card key={s.code} className={styles.summaryCard}>
                <span className={`${styles.bar} ${styles[s.code]}`} aria-hidden="true" />
                <div className={styles.summaryText}>
                  <strong>{s.name}</strong>
                  <span className={styles.sub}>{t(`shift.${s.code}`)}</span>
                  <span className="mono">
                    {s.segments.map((x) => `${x.start}–${x.end}`).join(', ')}
                  </span>
                  <span className={`${styles.sub} mono`}>{durationText(s.segments)}</span>
                </div>
              </Card>
            ))}
          </section>
          <Card as="section" aria-labelledby="templates-title" className={styles.panel}>
            <div className={styles.panelHead}>
              <h2 id="templates-title">{t('shiftSettings.shiftTypes')}</h2>
              <p className={styles.hint}>{t('shiftSettings.templatesHint')}</p>
            </div>
            <div className={styles.rows}>
              {timed.map((s) => (
                <ShiftTypeCard key={s.code} type={s} />
              ))}
            </div>
          </Card>
          <Card className={styles.panel}>
            <SettingsForm settings={settings.data.settings} coverRules={settings.data.coverRules} />
          </Card>
        </>
      )}
    </Page>
  );
}
