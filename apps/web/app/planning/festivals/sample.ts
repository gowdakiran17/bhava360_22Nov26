export const sample = {
  profile: {
    name: 'Asha',
    birthDate: '1999-01-20',
    birthTime: '14:00',
    city: 'Bengaluru',
    rising: 'Taurus',
    moon: 'Aquarius',
    nakshatra: 'Shatabhisha',
  },
  today: 3,
  highlighted: 14,
} as const;

export const events = [
  [4, 'Vrat', 'Utpanna', 'EkadashiNote'],
  [6, 'Vrat', 'Pradosh', 'PradoshNote'],
  [8, 'Vrat', 'Amavasya', 'MoonDay'],
  [13, 'Vrat', 'Vinayaka', 'VinayakaNote'],
  [14, 'Festival', 'Vivah', 'VivahNote'],
  [15, 'Festival', 'Subramanya', 'SubramanyaNote'],
  [16, 'Festival', 'Dhanu', 'DhanuNote'],
  [20, 'Vrat', 'Mokshada', 'EkadashiNote'],
  [21, 'Vrat', 'Pradosh', 'PradoshNote'],
  [22, 'Festival', 'Hanuman', 'HanumanNote'],
  [23, 'Festival', 'Datta', 'DattaNote'],
  [24, 'Vrat', 'Purnima', 'MoonDay'],
  [25, 'Holiday', 'Christmas', 'PublicHoliday'],
  [26, 'Vrat', 'Sankashti', 'SankashtiNote'],
] as const;

export const reminderTypes = [
  ['Ekadashi', 'ParanaReminder', 'moon', true],
  ['PradoshShort', 'Evening', 'flame', true],
  ['Sankashti', 'Moonrise', 'moon', false],
  ['MoonPair', 'Monthly', 'target', false],
  ['Major', 'MajorNote', 'spark', true],
  ['Eclipses', 'EclipseReminder', 'orbit', true],
] as const;
