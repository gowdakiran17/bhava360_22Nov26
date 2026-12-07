export * from './chrome';
import type { Locale } from '@bhava360/i18n';
export const profiles = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'].map(
  (name) => ({ id: name, name }),
);
export const tones = {
  Today: ['Steady', 'Take care', 'Steady'],
  Week: ['Steady', 'Steady', 'Supportive'],
  Month: ['Supportive', 'Take care', 'Supportive'],
} as const;
export const week = [
  [30, 'Home', 'Steady'],
  [1, 'Routine', 'Take care'],
  [2, 'Plan', 'Steady'],
  [3, 'Light', 'Take care'],
  [4, 'Light', 'Take care'],
  [5, 'Errands', 'Supportive'],
  [6, 'Easy', 'Steady'],
] as const;
export const ahead = [
  [8, 'sampleAhead1', 'Take care'],
  [14, 'sampleAhead2', 'Supportive'],
  [15, 'sampleAhead3', 'Supportive'],
] as const;
export const dates = [
  [9, 'sampleMonthKey1', 'Supportive'],
  [14, 'sampleMonthKey2', 'Supportive'],
  [16, 'sampleMonthKey3', 'Steady'],
  [24, 'sampleMonthKey4', 'Steady'],
] as const;
export const day = {
  sunrise: 388,
  sunset: 1070,
  now: 580,
  windows: [
    ['homeBestAbhijit', 'sampleGoodAbhijit', 706, 752],
    ['homeGoodVenusHora', 'sampleGoodVenus', 956, 1013],
    ['homeAvoidRahuKaal', 'sampleGoodRahu', 814, 900],
  ],
} as const;
// Format fixture civil minutes directly. UTC is a formatting frame, not a conversion from IST.
export function clock(locale: Locale, minutes: number, omitPeriod = false) {
  const parts = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  }).formatToParts(Date.UTC(2026, 11, 3, 0, minutes));
  return parts
    .filter((p) => !omitPeriod || p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .replaceAll('\u202f', ' ')
    .trim();
}
export function weekday(locale: Locale, date: number) {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(Date.UTC(2026, date === 30 ? 10 : 11, date));
}

import { catalogue } from '@bhava360/i18n';
import type { TodayModel, WindowRow } from './today';

export function sampleToday(locale: Locale, unknown: boolean): TodayModel {
  const c = catalogue(locale);
  const local = (en: string, kn: string, hi: string) => ({ en, kn, hi })[locale];
  const stamp = (day: number) => '2026-12-' + String(day).padStart(2, '0');
  const row = (id: string, title: string, start: number, end: number, detail?: string, props?: Partial<WindowRow>): WindowRow => ({
    id, title, detail, time: clock(locale, start) + (end === start ? '' : ' – ' + clock(locale, end)),
    ...props,
    range: props?.tone || props?.best
      ? [Math.max(0, (start - 389) / 6.83), Math.min(100, (end - 389) / 6.83)]
      : undefined,
  });
  const routine = local('You can keep to routine', 'ದಿನಚರಿಗೆ ಒತ್ತು ಕೊಡಬಹುದು', 'आप दिनचर्या पर ध्यान दे सकते हैं');
  const caution = { tone: 'Take care' } as const;
  const full = [
    row('amrit', local('Amrit Kalam', 'ಅಮೃತ ಕಾಲ', 'अमृत काल'), 372, 477),
    row('rahu', local('Rahu Kalam', 'ರಾಹು ಕಾಲ', 'राहु काल'), 474, 560, routine, { ...caution, past: true }),
    row('focus', local('Good for focused work', 'ಏಕಾಗ್ರ ಕೆಲಸಕ್ಕೆ ಒಳ್ಳೆಯದು', 'एकाग्र काम के लिए अच्छा'), 560, 645,
      local('Follow-ups and study may go smoothly', 'ಅಧ್ಯಯನ ಸುಗಮವಾಗಬಹುದು', 'पढ़ाई सहज हो सकती है'), { tone: 'Supportive', current: true }),
    row('yama', local('Yamaganda', 'ಯಮಗಂಡ', 'यमगण्ड'), 645, 730, routine, caution),
    row('abhijit', local('Abhijit', 'ಅಭಿಜಿತ್', 'अभिजित'), 708, 753),
    row('dur1', local('Durmuhurta', 'ದುರ್ಮುಹೂರ್ತ', 'दुर्मुहूर्त'), 753, 799, routine),
    row('gulika', local('Gulika', 'ಗುಳಿಕ', 'गुलिक'), 816, 901, routine, caution),
    row('dur2', local('Durmuhurta', 'ದುರ್ಮುಹೂರ್ತ', 'दुर्मुहूर्त'), 890, 936, routine),
    row('vishti', local('Vishti karana', 'ವಿಷ್ಟಿ ಕರಣ', 'विष्टि करण'), 389, 915),
    row('star', local('Moon enters Anuradha', 'ಚಂದ್ರ ಅನುರಾಧಾ ಪ್ರವೇಶ', 'चंद्रमा अनुराधा में'), 948, 948),
    row('yoga', local('Sarvartha Siddhi yoga', 'ಸರ್ವಾರ್ಥ ಸಿದ್ಧಿ ಯೋಗ', 'सर्वार्थ सिद्धि योग'), 948, 1829),
    row('evening', local('Easy evening', 'ಹಗುರ ಸಂಜೆ', 'सहज शाम'), 987, 1072,
      local('Family, friends, a calm call', 'ಕುಟುಂಬ, ಗೆಳೆಯರು, ಶಾಂತ ಕರೆ', 'परिवार, दोस्त, सुकून की बातचीत'), { best: true }),
  ];
  const dayTones = ['Supportive', 'Steady', 'Supportive', 'Supportive', 'Supportive', 'Supportive', 'Take care'] as const;
  return {
    chips: [local('◐ Krishna Chaturdashi', '◐ ಕೃಷ್ಣ ಚತುರ್ದಶಿ', '◐ कृष्ण चतुर्दशी'),
      local('◕ Masik Shivaratri tonight', '◕ ಇಂದು ಮಾಸಿಕ ಶಿವರಾತ್ರಿ', '◕ आज मासिक शिवरात्रि')],
    week: dayTones.map((tone, index) => ({
      date: stamp(index + 7), day: weekday(locale, index + 7), number: String(index + 7),
      tone, keyDate: index === 1 || index === 6, today: index === 0,
    })),
    day: {
      tone: 'Supportive',
      verdict: local('A good working day; finish what’s open before starting fresh.', 'ಕೆಲಸಕ್ಕೆ ಒಳ್ಳೆಯ ದಿನ. ಹೊಸದನ್ನು ಆರಂಭಿಸುವ ಮೊದಲು ಬಾಕಿ ಕೆಲಸ ಮುಗಿಸಬಹುದು.', 'काम के लिए अच्छा दिन। नई शुरुआत से पहले खुले काम पूरे कर सकते हैं।'),
      ai: local('Asha, a work task you complete before mid-afternoon may feel rewarding. The evening may suit unhurried time with family.', 'ಆಶಾ, ಮಧ್ಯಾಹ್ನದ ಮೊದಲು ಮುಗಿಸುವ ಕೆಲಸ ತೃಪ್ತಿ ನೀಡಬಹುದು. ಸಂಜೆ ಕುಟುಂಬಕ್ಕೆ ಸಮಯ ಕೊಡಬಹುದು.', 'आशा, दोपहर से पहले पूरा किया हुआ काम संतोष दे सकता है। शाम परिवार के साथ बिता सकती हैं।'),
      moon: local('Good for work from 9:20 AM', 'ಬೆಳಿಗ್ಗೆ 9:20ರಿಂದ ಕೆಲಸಕ್ಕೆ ಒಳ್ಳೆಯದು', 'सुबह 9:20 से काम के लिए अच्छा'),
      star: unknown ? c.homeV13NeedsTime : local('Good till 3:48 PM, then gentle', '3:48ರವರೆಗೆ ಒಳ್ಳೆಯದು, ನಂತರ ನಿಧಾನ', '3:48 तक अच्छा, फिर हल्की गति'),
      areas: [
        { label: local('Work', 'ಕೆಲಸ', 'काम'), tone: 'Supportive' },
        { label: local('Money', 'ಹಣ', 'धन'), tone: 'Take care' },
        { label: local('Love', 'ಪ್ರೀತಿ', 'प्रेम'), tone: 'Supportive' },
      ],
      why: local('The Moon moves through a part of the sky that may favour work for you, and today’s lunar day may suit finishing.', 'ಚಂದ್ರನ ಚಲನೆ ಕೆಲಸಕ್ಕೆ ನೆರವಾಗಬಹುದು. ಇಂದಿನ ತಿಥಿ ಬಾಕಿ ಕೆಲಸ ಮುಗಿಸಲು ಹೊಂದಬಹುದು.', 'चंद्रमा की चाल काम में सहायक हो सकती है। आज की तिथि अधूरे काम पूरे करने में मदद कर सकती है।'),
    },
    times: {
      rows: full.filter(row => ['focus', 'yama', 'gulika', 'evening'].includes(row.id)),
      full, rise: clock(locale, 389), set: clock(locale, 1072), now: (610 - 389) / 6.83,
      detail: local('Mon 7 Dec · Bengaluru · sunrise 6:29 AM, sunset 5:52 PM', 'ಸೋಮ 7 ಡಿಸೆಂ · ಬೆಂಗಳೂರು · ಸೂರ್ಯೋದಯ 6:29, ಸೂರ್ಯಾಸ್ತ 5:52', 'सोम 7 दिसं · बेंगलुरु · सूर्योदय 6:29, सूर्यास्त 5:52'),
      past: local('Rahu Kalam 7:54 – 9:20 AM has passed', 'ರಾಹು ಕಾಲ 7:54 – 9:20 ಮುಗಿದಿದೆ', 'राहु काल 7:54 – 9:20 बीत गया'),
      note: unknown
        ? local('Fri 18 Dec, from 4:10 PM, may suit new starts. Add your birth time to see your own days.', 'ಶುಕ್ರ 18 ಡಿಸೆಂ 4:10ರಿಂದ ಹೊಸ ಆರಂಭಕ್ಕೆ ಹೊಂದಬಹುದು.', 'शुक्र 18 दिसं, 4:10 से नई शुरुआत के लिए अनुकूल हो सकता है।')
        : local('Today may suit finishing. Your next good day for a fresh start may be Fri 18 Dec, from 4:20 PM.', 'ಇಂದು ಮುಗಿಸಲು ಹೊಂದಬಹುದು. ಹೊಸ ಆರಂಭಕ್ಕೆ ಶುಕ್ರ 18 ಡಿಸೆಂ 4:20ರಿಂದ ಹೊಂದಬಹುದು.', 'आज काम पूरा करना सहज हो सकता है। नई शुरुआत के लिए शुक्र 18 दिसं, 4:20 से अनुकूल हो सकता है।'),
    },
    sky: {
      star: local('Vishakha, then Anuradha at 3:48 PM', 'ವಿಶಾಖಾ, ನಂತರ 3:48ಕ್ಕೆ ಅನುರಾಧಾ', 'विशाखा, फिर 3:48 बजे अनुराधा'),
      favour: local('Steady effort toward a goal, study and finishing work. Friendships and teamwork after 3:48 PM.', 'ಗುರಿ, ಅಧ್ಯಯನ ಮತ್ತು ಬಾಕಿ ಕೆಲಸ. ನಂತರ ಸ್ನೇಹ ಮತ್ತು ತಂಡದ ಕೆಲಸ.', 'लक्ष्य, पढ़ाई और अधूरे काम। बाद में मित्रता और टीम का काम।'),
      easy: local('Big launches and signings today may benefit from more time.', 'ದೊಡ್ಡ ಆರಂಭ ಮತ್ತು ಸಹಿಗಳಿಗೆ ಹೆಚ್ಚು ಸಮಯ ಕೊಡಬಹುದು.', 'बड़ी शुरुआत और हस्ताक्षर के लिए थोड़ा और समय दे सकते हैं।'),
      tiles: [
        { label: local('Tithi', 'ತಿಥಿ', 'तिथि'), title: local('Krishna Chaturdashi', 'ಕೃಷ್ಣ ಚತುರ್ದಶಿ', 'कृष्ण चतुर्दशी'), detail: clock(locale, 253) + ' · ' + weekday(locale, 8) },
        { label: local('Yoga', 'ಯೋಗ', 'योग'), title: local('Sukarma', 'ಸುಕರ್ಮ', 'सुकर्मा'), detail: clock(locale, 486) + ' · ' + weekday(locale, 8) },
        { label: local('Karana', 'ಕರಣ', 'करण'), title: local('Vishti, then Shakuni', 'ವಿಷ್ಟಿ, ನಂತರ ಶಕುನಿ', 'विष्टि, फिर शकुनि'), detail: clock(locale, 915) },
        { label: local('Sun · Moon', 'ಸೂರ್ಯ · ಚಂದ್ರ', 'सूर्य · चंद्रमा'), title: clock(locale, 389) + ' – ' + clock(locale, 1072),
          detail: local('Moon in Scorpio from 9:20 AM', '9:20ರಿಂದ ವೃಶ್ಚಿಕದಲ್ಲಿ ಚಂದ್ರ', '9:20 से चंद्रमा वृश्चिक में') },
      ],
    },
    unknownPeriod: unknown,
    periods: [
      { label: local('Main', 'ಮುಖ್ಯ', 'मुख्य'), title: local('Jupiter', 'ಗುರು', 'गुरु'), date: '28 Jan 2030', progress: 78,
        detail: local('A longer chapter where growth through people you know and long-held goals may be the theme.', 'ಪರಿಚಿತರು ಮತ್ತು ದೀರ್ಘಕಾಲದ ಗುರಿಗಳ ಮೂಲಕ ಬೆಳವಣಿಗೆ ಸಾಧ್ಯ.', 'परिचित लोगों और लंबे समय के लक्ष्यों से विकास संभव है।') },
      { label: local('Within it', 'ಅದರೊಳಗೆ', 'इसके भीतर'), title: local('Mars', 'ಮಂಗಳ', 'मंगल'), date: '4 Sep 2027', progress: 22,
        detail: local('Effort, fitness routines and fair competition may be favoured.', 'ಪ್ರಯತ್ನ ಮತ್ತು ಆರೋಗ್ಯದ ದಿನಚರಿ ನೆರವಾಗಬಹುದು.', 'मेहनत और व्यायाम की दिनचर्या अनुकूल हो सकती है।') },
      { label: local('This week', 'ಈ ವಾರ', 'इस सप्ताह'), title: local('Rahu → Jupiter', 'ರಾಹು → ಗುರು', 'राहु → गुरु'), date: 'Wed 9 Dec',
        detail: local('A short stretch for learning and planning may begin on Wednesday.', 'ಬುಧವಾರದಿಂದ ಕಲಿಕೆ ಮತ್ತು ಯೋಜನೆಗೆ ಸಮಯ ಹೊಂದಬಹುದು.', 'बुधवार से सीखने और योजना बनाने का समय मिल सकता है।') },
    ],
    shifts: [
      { icon: '♄', title: local('Saturn: the last phase of your 7½-year cycle', 'ಶನಿ: ನಿಮ್ಮ ಏಳೂವರೆ ವರ್ಷದ ಚಕ್ರದ ಕೊನೆಯ ಹಂತ', 'शनि: साढ़े सात साल के चक्र का अंतिम चरण'),
        detail: local('A long, demanding stretch may be easing. Savings and family conversations may reward patience.', 'ದೀರ್ಘ ಕಾಲದ ಒತ್ತಡ ಕಡಿಮೆಯಾಗಬಹುದು. ಉಳಿತಾಯ ಮತ್ತು ಕುಟುಂಬ ಮಾತುಕತೆಯಲ್ಲಿ ತಾಳ್ಮೆ ನೆರವಾಗಬಹುದು.', 'लंबा कठिन दौर हल्का हो सकता है। बचत और परिवार की बातचीत में धैर्य मदद कर सकता है।'),
        dates: ['3 Jun 2027', '20 Oct 2027', '23 Feb 2028'] },
      { icon: '♃', title: local('Jupiter: supportive for partnerships', 'ಗುರು: ಸಹಭಾಗಿತ್ವಕ್ಕೆ ಬೆಂಬಲ', 'गुरु: साझेदारी में सहयोग'),
        detail: local('Support from others may come more easily until late January.', 'ಜನವರಿ ಕೊನೆಯವರೆಗೂ ಇತರರ ಬೆಂಬಲ ಸುಲಭವಾಗಿ ಸಿಗಬಹುದು.', 'जनवरी के अंत तक दूसरों का सहयोग सहज मिल सकता है।'),
        dates: ['25 Jan 2027', '26 Jun 2027'] },
    ],
    upcoming: [
      { date: stamp(8), title: local('Amavasya (new Moon)', 'ಅಮಾವಾಸ್ಯೆ', 'अमावस्या'), detail: local('A quiet day may suit rest and remembrance.', 'ವಿಶ್ರಾಂತಿ ಮತ್ತು ಸ್ಮರಣೆಗೆ ಹೊಂದಬಹುದು.', 'विश्राम और स्मरण के लिए समय मिल सकता है।') },
      { date: stamp(13), title: local('Vinayaka Chaturthi', 'ವಿನಾಯಕ ಚತುರ್ಥಿ', 'विनायक चतुर्थी') },
      { date: stamp(16), title: local('Dhanu Sankranti · Dhanurmasa begins', 'ಧನು ಸಂಕ್ರಾಂತಿ · ಧನುರ್ಮಾಸ ಆರಂಭ', 'धनु संक्रांति · धनुर्मास आरंभ') },
      { date: stamp(18), title: unknown ? local('Widely good day for new starts', 'ಹೊಸ ಆರಂಭಕ್ಕೆ ಸಾಮಾನ್ಯವಾಗಿ ಒಳ್ಳೆಯ ದಿನ', 'नई शुरुआत के लिए सामान्यतः अच्छा दिन')
        : local('Good day for a new start', 'ಹೊಸ ಆರಂಭಕ್ಕೆ ಒಳ್ಳೆಯ ದಿನ', 'नई शुरुआत के लिए अच्छा दिन'), personal: !unknown },
      { date: stamp(20), title: local('Mokshada Ekadashi', 'ಮೋಕ್ಷದಾ ಏಕಾದಶಿ', 'मोक्षदा एकादशी'), detail: local('Parana on Mon 21 Dec, 6:36 – 10:23 AM.', 'ಸೋಮ 21 ಡಿಸೆಂ ಪಾರಣೆ 6:36 – 10:23.', 'सोम 21 दिसं पारण 6:36 – 10:23।') },
      { date: stamp(29), title: local('Go-gently days for you', 'ನಿಧಾನವಾಗಿ ಸಾಗಲು ದಿನಗಳು', 'हल्की गति वाले दिन'), personal: true },
      { date: '2027-02-21', title: local('Lunar eclipse', 'ಚಂದ್ರಗ್ರಹಣ', 'चंद्र ग्रहण'), detail: local('Visible from Bengaluru, peak 4:42 AM.', 'ಬೆಂಗಳೂರಿನಿಂದ ಕಾಣುತ್ತದೆ, ಗರಿಷ್ಠ 4:42.', 'बेंगलुरु से दिखाई देगा, चरम 4:42।') },
    ],
    prompts: [
      unknown ? local('How can I find my birth time?', 'ನನ್ನ ಜನ್ಮ ಸಮಯ ಹೇಗೆ ತಿಳಿಯಬಹುದು?', 'अपना जन्म समय कैसे जानूँ?')
        : local('Is Fri 18 Dec good for my new start?', 'ಶುಕ್ರ 18 ಡಿಸೆಂ ಹೊಸ ಆರಂಭಕ್ಕೆ ಹೊಂದಬಹುದೇ?', 'क्या शुक्र 18 दिसं नई शुरुआत के लिए अच्छा है?'),
      local('What does my Mars phase mean for work?', 'ಮಂಗಳದ ಹಂತ ಕೆಲಸಕ್ಕೆ ಏನು ಸೂಚಿಸುತ್ತದೆ?', 'मंगल का दौर काम के लिए क्या बताता है?'),
      local('How can I handle Saturn’s last phase with money?', 'ಶನಿಯ ಕೊನೆಯ ಹಂತದಲ್ಲಿ ಹಣವನ್ನು ಹೇಗೆ ನಿಭಾಯಿಸಬಹುದು?', 'शनि के अंतिम चरण में धन कैसे संभालूँ?'),
    ],
  };
}
