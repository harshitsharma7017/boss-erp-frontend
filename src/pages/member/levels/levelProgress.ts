import type { TFunction } from 'i18next';
import type { MyLevels } from '@contract';

/** Progress inside the current level, and the words for what is left (or the top level). */
export function levelProgress(data: MyLevels, t: TFunction, nf: Intl.NumberFormat) {
  const top = data.nextLevelXp === null;
  return {
    value: top ? 1 : data.xp - data.levelStartXp,
    max: top ? 1 : data.nextLevelXp! - data.levelStartXp,
    text: top
      ? t('levels.maxLevel')
      : t('levels.toNext', { xp: nf.format(data.nextLevelXp! - data.xp), level: data.level + 1 }),
  };
}
