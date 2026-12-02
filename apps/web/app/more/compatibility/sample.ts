export const pair = [
  {
    id: 'asha',
    initial: 'A',
    name: 'compatAsha',
    birth: 'compatAshaBirth',
    moon: 'compatAshaMoon',
    mars: 'compatAshaMars',
    marsSummary: 'compatAshaMarsSummary',
    life: 'compatAshaLife',
    path: 4,
    nature: 'compatAshaNature',
    star: 'compatAshaStar',
  },
  {
    id: 'ravi',
    initial: 'R',
    name: 'compatRavi',
    birth: 'compatRaviBirth',
    moon: 'compatRaviMoon',
    mars: 'compatRaviMars',
    marsSummary: 'compatRaviMarsSummary',
    life: 'compatRaviLife',
    path: 33,
    nature: 'compatRaviNature',
    star: 'compatRaviStar',
  },
] as const;

export type SampleProfile = (typeof pair)[number];

export const checks = [
  { name: 'compatVarna', title: 'compatSharedValues', summary: 'compatVarnaSummary', band: 'natural' },
  { name: 'compatBhakoot', title: 'compatFamilyGrowth', summary: 'compatBhakootSummary', band: 'natural' },
  { name: 'compatNadi', title: 'compatEnergy', summary: 'compatNadiSummary', band: 'natural' },
  { name: 'compatVashya', title: 'compatMutualPull', summary: 'compatVashyaSummary', band: 'good' },
  { name: 'compatTara', title: 'compatWellbeing', summary: 'compatTaraSummary', band: 'good' },
  { name: 'compatYoni', title: 'compatCloseness', summary: 'compatYoniSummary', band: 'good' },
  { name: 'compatGrahaMaitri', title: 'compatFriendship', summary: 'compatGrahaSummary', band: 'good' },
  { name: 'compatGana', title: 'compatTemperament', summary: 'compatGanaSummary', band: 'care' },
] as const;

export const western = [
  { name: 'compatSun', signs: ['compatCapricorn', 'compatPisces'], summary: 'compatSunSummary', band: 'good' },
  { name: 'compatMoon', signs: ['compatPisces', 'compatCapricorn'], summary: 'compatMoonSummary', band: 'good' },
  { name: 'compatVenus', signs: ['compatAquarius', 'compatTaurus'], summary: 'compatVenusSummary', band: 'calm' },
] as const;

export const ideas = [
  { title: 'compatPauseWord', summary: 'compatPauseSummary', icon: 'pause' },
  { title: 'compatWeekly', summary: 'compatWeeklySummary', icon: 'calday' },
  { title: 'compatShowLove', summary: 'compatShowLoveSummary', icon: 'chat' },
  { title: 'compatBigTalks', summary: 'compatBigTalksSummary', icon: 'sun' },
] as const;
