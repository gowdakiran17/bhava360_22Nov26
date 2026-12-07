import { homeAreaTopics, type HomeArea, type HomeInterests } from '@bhava360/i18n';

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
