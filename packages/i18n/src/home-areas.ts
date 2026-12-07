export const homeAreaTopics = {
  work: ['Boss', 'JobChange', 'Interview', 'Appraisal', 'OfficeStress'],
  business: ['Deals', 'Launch', 'Dues', 'Trips'],
  family: ['ChildStudy', 'ChildHealth', 'ChildMarriage', 'Naming', 'Elders'],
  love: ['Meeting', 'MarriageTalks', 'CoupleTime'],
  study: ['Exams', 'Results', 'Admissions', 'Focus'],
  money: ['Savings', 'Loans', 'BigPurchase'],
  health: ['Checkups', 'Sleep', 'Stress'],
  tough: ['Delays', 'Stress', 'HealthWorry', 'Relationship'],
} as const;
export type HomeArea = keyof typeof homeAreaTopics;
export type HomeInterests = { areas: HomeArea[]; topics: string[] };

export function isHomeArea(value: string): value is HomeArea {
  return Object.hasOwn(homeAreaTopics, value);
}

export function validHomeInterests(areas: string[], topics: string[]): HomeInterests | null {
  if (new Set(areas).size !== areas.length || new Set(topics).size !== topics.length || !areas.every(isHomeArea)) return null;
  const allowedTopics: readonly string[] = areas[0] ? homeAreaTopics[areas[0]] : [];
  return topics.every(topic => allowedTopics.includes(topic)) ? { areas, topics } : null;
}
