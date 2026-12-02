export const periods = ['Today', 'Week', 'Month'] as const;
export type Period = (typeof periods)[number];
export const titles = {
  Today: 'homeToday',
  Week: 'homeWeek',
  Month: 'homeYourMonth',
} as const;
export const areas = [
  { key: 'Work', icon: 'work' },
  { key: 'Money', icon: 'money' },
  { key: 'Relationships', icon: 'love' },
] as const;
export function fill(template: string, params: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (match, key) => params[key] ?? match);
}
