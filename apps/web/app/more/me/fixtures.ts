export const profiles = [
  {
    id: 'asha',
    name: 'Asha',
    relation: 'meYou',
    date: 'meAshaDate',
    time: 'meAshaTime',
    city: 'meBengaluru',
  },
  {
    id: 'ravi',
    name: 'Ravi',
    relation: 'mePartner',
    date: 'meRaviDate',
    time: 'meRaviTime',
    city: 'meMysuru',
  },
  {
    id: 'meera',
    name: 'Meera',
    relation: 'meSister',
    date: 'meMeeraDate',
    time: 'meMeeraTime',
    city: 'meHubballi',
  },
] as const;

export type Profile = (typeof profiles)[number];

export const initialReminders = [
  { label: 'meToday', detail: 'meTodayTime', icon: 'bell', tint: 'inner', on: true },
  { label: 'meGoodTime', detail: 'meGoodTimeNext', icon: 'calday', tint: 'health', on: true },
  { label: 'meWeekly', detail: 'meWeeklyTime', icon: 'sun', tint: 'work', on: true },
  { label: 'meFestival', detail: 'meFestivalTime', icon: 'diya', tint: 'love', on: false },
] as const;

export const savedItems = [
  { label: 'meSavedAnswers', detail: 'meSavedLatest', icon: 'bookmark', tint: 'family', count: 3 },
  { label: 'meSavedDates', detail: 'meSavedDatesDetail', icon: 'calday', tint: 'health', count: 2 },
  { label: 'meReports', detail: 'meReportsSoon', icon: 'doc', tint: 'money', count: null },
] as const;

export const sampleEmail = 'asha.sample@example.com';
