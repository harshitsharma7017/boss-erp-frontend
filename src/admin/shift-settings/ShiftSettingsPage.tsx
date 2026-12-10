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
import { SHIFT_COLORS, type ShiftColor, createShiftTypeRequestSchema } from '@contract';
import { Clock, Plus } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { SHIFT_COLOR_HEX } from '../../lib/shiftCatalog';
import { Loading } from '../../components/Loading';
import { Sheet } from '../../components/Sheet';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card } from '../../components/ui/ui';
import { TIME_OPTIONS, nextMonday, tomorrow } from '../../lib/dates';
import { durationText } from './duration';
import {
  useArchiveShiftType,
  useCreateShiftType,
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

const swatchStyle = (color: ShiftColor | null) =>
  color ? { background: SHIFT_COLOR_HEX[color] } : undefined;

/** An owner-made type: read-only times, and Delete (archive) with a confirm that says what stays. */
function OwnTypeCard({ type }: { type: ShiftTypeDto }) {
  const { t } = useTranslation();
  const archive = useArchiveShiftType();
  const [confirming, setConfirming] = useState(false);
  return (
    <section className={styles.row} aria-label={type.name}>
      <span className={styles.nameField}>
        <span className={styles.colLabel}>{t('shiftSettings.name')}</span>
        <span className={styles.nameWrap}>
          <span className={styles.swatch} style={swatchStyle(type.color)} aria-hidden="true" />
          <strong>{type.name}</strong>
        </span>
      </span>
      <span className={styles.category}>
        <span className={styles.colLabel}>{t('shiftSettings.category')}</span>
        <Badge>{t('shiftSettings.ownBadge')}</Badge>
      </span>
      <div className={styles.segments}>
        <span className="mono">{type.segments.map((x) => `${x.start}–${x.end}`).join(', ')}</span>
      </div>
      <span className={styles.duration}>
        <span className={styles.colLabel}>{t('shiftSettings.duration')}</span>
        <span className="mono">{durationText(type.segments)}</span>
      </span>
      <span className={styles.rowAction}>
        <Button variant="danger" onClick={() => setConfirming(true)}>
          {t('shiftSettings.delete')}
        </Button>
      </span>
      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t('shiftSettings.deleteTitle', { name: type.name })}
      >
        <div className={styles.confirm}>
          <p>{t('shiftSettings.deleteBody')}</p>
          {archive.isError && (
            <p role="alert" className={styles.error}>
              {t('shiftSettings.error')}
            </p>
          )}
          <div className={styles.actions}>
            <Button
              variant="danger"
              disabled={archive.isPending}
              onClick={() => archive.mutate(type.code, { onSuccess: () => setConfirming(false) })}
            >
              {t('shiftSettings.deleteConfirm')}
            </Button>
            <Button onClick={() => setConfirming(false)}>{t('roster.picker.cancel')}</Button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}

const FIRST_SEGMENT: Segment = { start: '09:00', end: '15:00' };

function CreateShiftSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const create = useCreateShiftType();
  const [name, setName] = useState('');
  const [color, setColor] = useState<ShiftColor | ''>('');
  const [segments, setSegments] = useState<Segment[]>([FIRST_SEGMENT]);
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = createShiftTypeRequestSchema.safeParse({
      name,
      segments,
      color: color || null,
    });
    if (!parsed.success) {
      const path = parsed.error.issues[0]?.path[0];
      return setError(
        t(path === 'name' ? 'shiftSettings.nameInvalid' : 'shiftSettings.segmentsInvalid'),
      );
    }
    setError(null);
    create.mutate(parsed.data, {
      onSuccess: () => {
        setName('');
        setColor('');
        setSegments([FIRST_SEGMENT]);
        onClose();
      },
      onError: (err) =>
        setError(
          err instanceof ApiError && err.status === 409
            ? t('shiftSettings.nameTaken')
            : t('shiftSettings.error'),
        ),
    });
  }

  return (
    <Sheet open={open} onClose={onClose} title={t('shiftSettings.create')}>
      <form onSubmit={submit} className={styles.confirm} aria-label={t('shiftSettings.create')}>
        <label className={styles.field}>
          <span>{t('shiftSettings.name')}</span>
          <input
            className={styles.input}
            value={name}
            maxLength={30}
            required
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>{t('shiftSettings.color')}</span>
          <select
            className={styles.input}
            value={color}
            onChange={(e) => setColor(e.target.value as ShiftColor | '')}
          >
            <option value="">{t('shiftSettings.colors.none')}</option>
            {SHIFT_COLORS.map((c) => (
              <option key={c} value={c}>
                {t(`shiftSettings.colors.${c}`)}
              </option>
            ))}
          </select>
        </label>
        {segments.map((seg, i) => (
          <SegmentFields
            key={i}
            label={t('roster.picker.segment', { n: i + 1 })}
            segment={seg}
            onChange={(s) => setSegments((list) => list.map((x, j) => (j === i ? s : x)))}
          />
        ))}
        {segments.length < 2 ? (
          <Button onClick={() => setSegments((l) => [...l, { start: '17:00', end: '21:00' }])}>
            {t('roster.picker.addSegment')}
          </Button>
        ) : (
          <Button onClick={() => setSegments((l) => l.slice(0, 1))}>
            {t('roster.picker.removeSegment')}
          </Button>
        )}
        <p className={styles.hint}>
          {t('shiftSettings.createHint')} <span className="mono">{durationText(segments)}</span>
        </p>
        <p role="alert" className={styles.error}>
          {error}
        </p>
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={create.isPending}>
            {t('shiftSettings.createSubmit')}
          </Button>
          <Button onClick={onClose}>{t('roster.picker.cancel')}</Button>
        </div>
      </form>
    </Sheet>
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
  const [creating, setCreating] = useState(false);
  const timed = types.data?.shiftTypes.filter((s) => s.segments.length > 0) ?? [];
  return (
    <Page
      icon={Clock}
      title={t('nav.shiftManagement')}
      subtitle={t('shiftSettings.subtitle')}
      actions={
        <Button variant="primary" icon={Plus} compact onClick={() => setCreating(true)}>
          {t('shiftSettings.create')}
        </Button>
      }
    >
      <CreateShiftSheet open={creating} onClose={() => setCreating(false)} />
      {(types.isError || settings.isError) && <p role="alert">{t('shiftSettings.loadError')}</p>}
      {(!types.data || !settings.data) && !types.isError && !settings.isError && <Loading />}
      {types.data && settings.data && (
        <>
          <section className={styles.summary} aria-label={t('shiftSettings.shiftTypes')}>
            {timed.map((s) => (
              <Card key={s.code} className={styles.summaryCard}>
                <span
                  className={`${styles.bar} ${styles[s.code]}`}
                  style={swatchStyle(s.color)}
                  aria-hidden="true"
                />
                <div className={styles.summaryText}>
                  <strong>{s.name}</strong>
                  <span className={styles.sub}>
                    {s.builtIn ? t(`shift.${s.code}`) : t('shiftSettings.ownBadge')}
                  </span>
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
              {timed.map((s) =>
                s.builtIn ? (
                  <ShiftTypeCard key={s.code} type={s} />
                ) : (
                  <OwnTypeCard key={s.code} type={s} />
                ),
              )}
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
