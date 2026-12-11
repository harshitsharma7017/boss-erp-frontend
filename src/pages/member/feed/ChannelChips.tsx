import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Channel } from '@contract';
import { Tabs, type TabItem } from '../../../components/ui/ui';
import { channelLabel } from './feedLabels';
import styles from './Feed.module.css';

/** "All" plus one chip per channel, and a dismissible #tag chip while a tag filter is on. */
export function ChannelChips({
  channels,
  value,
  onChange,
  tag,
  onClearTag,
}: {
  channels: Channel[];
  /** Selected channel slug, or undefined for All. */
  value: string | undefined;
  onChange: (slug: string | undefined) => void;
  tag: string | undefined;
  onClearTag: () => void;
}) {
  const { t } = useTranslation();
  const items: TabItem<string>[] = [
    { id: 'all', label: t('feed.channel.all') },
    ...channels.map((c) => ({ id: c.slug, label: channelLabel(t, c) })),
  ];
  return (
    <div className={styles.chips}>
      <Tabs
        items={items}
        value={value ?? 'all'}
        onChange={(id) => onChange(id === 'all' ? undefined : id)}
        label={t('feed.channelsLabel')}
        scroll
      />
      {tag && (
        <button
          type="button"
          className={styles.tagChip}
          aria-label={t('feed.clearFilter', { tag: `#${tag}` })}
          onClick={onClearTag}
        >
          {t('feed.tagFilter', { tag })}
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
