import { homeAreaTopics, validHomeInterests, type HomeArea, type HomeInterests } from '@bhava360/i18n';

export const areaOptions = {
  work: { label: 'Work', icon: '💼', topics: homeAreaTopics.work },
  business: { label: 'Business', icon: '🏪', topics: homeAreaTopics.business },
  family: { label: 'Family', icon: '🏡', topics: homeAreaTopics.family },
  love: { label: 'Love', icon: '💞', topics: homeAreaTopics.love },
  study: { label: 'Study', icon: '📚', topics: homeAreaTopics.study },
  money: { label: 'Money', icon: '💰', topics: homeAreaTopics.money },
  health: { label: 'Health', icon: '🌿', topics: homeAreaTopics.health },
  tough: { label: 'Tough', icon: '🫶', topics: homeAreaTopics.tough },
} as const;
export type Area = HomeArea;
export const areas = Object.keys(areaOptions) as Area[];

export type HomeChoice = HomeInterests;


const preferenceKey = (profile: string) => 'bhava360.home.areas.' + profile;

export function readHomeChoice(storage: Pick<Storage, 'getItem'>, profile: string): HomeChoice | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(preferenceKey(profile)) ?? 'null');
    if (!value || typeof value !== 'object' || !('areas' in value) || !('topics' in value)) return null;
    const { areas, topics } = value;
    if (!Array.isArray(areas) || !Array.isArray(topics) ||
      !areas.every(item => typeof item === 'string') || !topics.every(item => typeof item === 'string')) return null;
    return validHomeInterests(areas, topics);
  } catch {
    return null;
  }
}

export function writeHomeChoice(storage: Pick<Storage, 'setItem'>, profile: string, choice: HomeChoice) {
  try {
    storage.setItem(preferenceKey(profile), JSON.stringify(choice));
  } catch {
    // Restricted browser storage leaves this visit's selection in component state.
  }
}

export function homeQuery(choice: HomeChoice, area?: Area) {
  const query = new URLSearchParams({ period: 'today', areas: choice.areas.join(','), topics: choice.topics.join(',') });
  if (area) query.set('area', area);
  return 'home?' + query;
}

const recentKey = 'bhava360.home.recent';

export function recentProfiles(storage: Pick<Storage, 'getItem'>): string[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(recentKey) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function visitProfile(storage: Pick<Storage, 'getItem' | 'setItem'>, id: string) {
  const order = [id, ...recentProfiles(storage).filter(other => other !== id)].slice(0, 5);
  try {
    storage.setItem(recentKey, JSON.stringify(order));
  } catch {
    // The switcher still works when the browser restricts local storage.
  }
  return order;
}
