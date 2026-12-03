export const sample = {
  name: 'Asha',
  birthDate: '20 Jan 1999',
  birthTime: '2:00 PM IST',
  birthPlace: 'Bengaluru',
  rising: 'Taurus',
  moon: 'Aquarius',
  nakshatra: 'Shatabhisha',
  year: 2027,
  price: '₹799',
  otherPrice: '₹399',
  bundlePrice: '₹999',
} as const;

export const short = ['premiumShortOne', 'premiumShortTwo', 'premiumShortThree'] as const;
export const shifts = [
  ['orbit', 'premiumSlower', 'premiumSlowerDate', 'premiumSlowerBody', 'warm'],
  ['home2', 'premiumHome', 'premiumHomeDate', 'premiumHomeBody', 'accent'],
  ['study', 'premiumIdeas', 'premiumIdeasDate', 'premiumIdeasBody', 'positive'],
] as const;
export const contents = [
  ['premiumShort', 'p. 2'],
  ['premiumPeriods', 'pp. 3–4'],
  ['premiumShifts', 'pp. 5–6'],
  ['premiumOneByOne', 'pp. 7–10'],
  ['premiumAreasToc', 'pp. 11–14'],
  ['premiumActions', 'p. 15'],
  ['premiumAbout', 'p. 16'],
] as const;
export const months = [
  ['premiumMonthJanMar', 'premiumSteady', 'premiumWindowOne', 'premiumSteadyBody', 'steady'],
  ['premiumMonthMarMay', 'premiumLearning', 'premiumWindowTwo', 'premiumLearningBody', 'positive'],
  ['premiumMonthMay', 'premiumGentle', 'premiumWindowThree', 'premiumGentleBody', 'accent'],
  ['premiumMonthMayJul', 'premiumComfort', 'premiumWindowFour', 'premiumComfortBody', 'positive'],
  ['premiumMonthSep', 'premiumChapter', 'premiumWindowFive', 'premiumChapterBody', 'positive'],
  ['premiumMonthNov', 'premiumStudy', 'premiumWindowSix', 'premiumStudyBody', 'positive'],
] as const;
export const vedic = [
  ['work', 'premiumCareer', 'premiumCareerBody', 'steady', null],
  ['love', 'premiumRelationships', 'premiumRelationshipsBody', 'affection', null],
  ['money', 'premiumMoney', 'premiumMoneyBody', 'warm', 'premiumFiveMin'],
  ['health', 'premiumHealth', 'premiumHealthBody', 'positive', 'premiumFourMin'],
] as const;
