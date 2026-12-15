import { catalogue, formatCivilClock, type Locale } from '@bhava360/i18n';
import type { TodayModel, WindowRow } from './today';
import type { DayAction, DayViewModel } from './day-view';
import type { Area } from './choice';
import { fill } from './chrome';
export const profiles = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'].map(
  (name) => ({ id: name, name }),
);
// Format fixture civil minutes directly. UTC is a formatting frame, not a conversion from IST.
export function clock(locale: Locale, minutes: number, omitPeriod = false) {
  const minuteOfDay = minutes % 1440;
  return formatCivilClock(locale, Math.floor(minuteOfDay / 60), String(minuteOfDay % 60).padStart(2, '0'), undefined, omitPeriod);
}
export function weekday(locale: Locale, date: number) {
  return new Intl.DateTimeFormat(locale, {
    weekday: locale === 'hi' ? 'long' : 'short',
    timeZone: 'UTC',
  }).format(Date.UTC(2026, date === 30 ? 10 : 11, date));
}


export function sampleToday(locale: Locale, unknown: boolean): TodayModel {
  const c = catalogue(locale);
  const local = (en: string, kn: string, hi: string) => ({ en, kn, hi })[locale];
  const stamp = (day: number) => '2026-12-' + String(day).padStart(2, '0');
  const row = (id: string, title: string, start: number, end: number, detail?: string, props?: Partial<WindowRow>): WindowRow => ({
    id, title, detail,
    time: clock(locale, start, end !== start && Math.floor(start / 720) === Math.floor(end / 720))
      + (end === start ? '' : ' – ' + clock(locale, end)) +
      (end >= 1440 ? ' ' + weekday(locale, 7 + Math.floor(end / 1440)) : ''),
    ...props,
    range: props?.tone || props?.best
      ? [Math.max(0, (start - 389) / 6.83), Math.min(100, (end - 389) / 6.83)]
      : undefined,
  });
  const routine = local('You can keep to routine', 'ದಿನಚರಿಗೆ ಒತ್ತು ಕೊಡಬಹುದು', 'आप दिनचर्या पर ध्यान दे सकते हैं');
  const caution = { tone: 'Take care' } as const;
  const full = [
    row('amrit', local('Amrit Kalam', 'ಅಮೃತ ಕಾಲ', 'अमृत काल'), 372, 477,
      local('A calm early slot', 'ಶಾಂತ ಮುಂಜಾನೆಯ ಸಮಯ', 'सुबह का शांत समय')),
    row('rahu', local('Rahu Kalam', 'ರಾಹು ಕಾಲ', 'राहु काल'), 474, 560, routine, { ...caution, past: true }),
    row('focus', local('Good for focused work', 'ಏಕಾಗ್ರ ಕೆಲಸಕ್ಕೆ ಒಳ್ಳೆಯದು', 'एकाग्र काम के लिए अच्छा'), 560, 645,
      local('Follow-ups and study may go smoothly', 'ಅಧ್ಯಯನ ಸುಗಮವಾಗಬಹುದು', 'पढ़ाई सहज हो सकती है'), { tone: 'Supportive', current: true }),
    row('yama', local('Yamaganda', 'ಯಮಗಂಡ', 'यमगण्ड'), 645, 730, routine, caution),
    row('abhijit', local('Abhijit', 'ಅಭಿಜಿತ್', 'अभिजित'), 708, 753,
      local('A short midday slot that may suit a start', 'ಹೊಸ ಆರಂಭಕ್ಕೆ ಹೊಂದಬಹುದಾದ ಮಧ್ಯಾಹ್ನದ ಸಮಯ', 'दोपहर का छोटा समय जो शुरुआत के लिए अनुकूल हो सकता है')),
    row('dur1', local('Durmuhurta', 'ದುರ್ಮುಹೂರ್ತ', 'दुर्मुहूर्त'), 753, 799, routine),
    row('gulika', local('Gulika', 'ಗುಳಿಕ', 'गुलिक'), 816, 901, routine, caution),
    row('dur2', local('Durmuhurta', 'ದುರ್ಮುಹೂರ್ತ', 'दुर्मुहूर्त'), 890, 936, routine),
    row('vishti', local('Vishti karana', 'ವಿಷ್ಟಿ ಕರಣ', 'विष्टि करण'), 389, 915,
      local('It may suit finishing work', 'ಕೆಲಸ ಮುಗಿಸಲು ಹೊಂದಬಹುದು', 'अधूरे काम पूरे कर सकते हैं')),
    row('star', local('Moon enters Anuradha', 'ಚಂದ್ರ ಅನುರಾಧಾ ಪ್ರವೇಶ', 'चंद्रमा अनुराधा में'), 948, 948,
      local('You can plan for a gentler evening', 'ಸಂಜೆ ಮೆಲ್ಲಗೆ ಸಾಗಬಹುದು', 'शाम हल्की रख सकते हैं')),
    row('yoga', local('Sarvartha Siddhi yoga', 'ಸರ್ವಾರ್ಥ ಸಿದ್ಧಿ ಯೋಗ', 'सर्वार्थ सिद्धि योग'), 948, 1829,
      local('Widely good, though gentler for you tonight', 'ಸಾಮಾನ್ಯವಾಗಿ ಒಳ್ಳೆಯದು, ಇಂದು ಸಂಜೆ ನಿಧಾನವಾಗಿ ಸಾಗಬಹುದು', 'आम तौर पर अच्छा समय, आप शाम हल्की रख सकते हैं')),
    row('evening', local('Easy evening', 'ಹಗುರ ಸಂಜೆ', 'सहज शाम'), 987, 1072,
      local('Family, friends, a calm call', 'ಕುಟುಂಬ, ಗೆಳೆಯರು, ಶಾಂತ ಕರೆ', 'परिवार, दोस्त, सुकून की बातचीत'), { best: true }),
  ];
  const dayTones = ['Supportive', 'Steady', 'Supportive', 'Supportive', 'Supportive', 'Supportive', 'Take care'] as const;
  return {
    chips: [local('Krishna Chaturdashi', 'ಕೃಷ್ಣ ಚತುರ್ದಶಿ', 'कृष्ण चतुर्दशी'),
      local('Masik Shivaratri tonight', 'ಇಂದು ಮಾಸಿಕ ಶಿವರಾತ್ರಿ', 'आज मासिक शिवरात्रि')],
    week: dayTones.map((tone, index) => ({
      date: stamp(index + 7), day: weekday(locale, index + 7), number: String(index + 7),
      tone, keyDate: index === 1 || index === 6, today: index === 0,
    })),
    day: {
      tone: 'Supportive',
      verdict: local('A good working day; finish what’s open before starting fresh.', 'ಕೆಲಸಕ್ಕೆ ಒಳ್ಳೆಯ ದಿನ. ಹೊಸದನ್ನು ಆರಂಭಿಸುವ ಮೊದಲು ಬಾಕಿ ಕೆಲಸ ಮುಗಿಸಬಹುದು.', 'काम के लिए अच्छा दिन। नई शुरुआत से पहले खुले काम पूरे कर सकते हैं।'),
      ai: local('Asha, a work task you complete before mid-afternoon may feel rewarding. The evening may suit unhurried time with family.', 'ಆಶಾ, ಮಧ್ಯಾಹ್ನದ ಮೊದಲು ಮುಗಿಸುವ ಕೆಲಸ ತೃಪ್ತಿ ನೀಡಬಹುದು. ಸಂಜೆ ಕುಟುಂಬಕ್ಕೆ ಸಮಯ ಕೊಡಬಹುದು.', 'आशा, दोपहर से पहले पूरा किया हुआ काम संतोष दे सकता है। शाम परिवार के साथ बिता सकती हैं।'),
      moon: local('Good for work from 9:20 AM', `${clock(locale, 560)}ರಿಂದ ಕೆಲಸಕ್ಕೆ ಒಳ್ಳೆಯದು`, `${clock(locale, 560)} से काम के लिए अच्छा`),
      star: unknown ? c.homeV13NeedsTime : local('Good till 3:48 PM, then gentle', `${clock(locale, 948)}ರವರೆಗೆ ಒಳ್ಳೆಯದು, ನಂತರ ನಿಧಾನ`, `${clock(locale, 948)} तक अच्छा, फिर हल्की गति`),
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
      detail: local('Mon 7 Dec · Bengaluru · sunrise 6:29 AM, sunset 5:52 PM', `ಸೋಮ 7 ಡಿಸೆಂ · ಬೆಂಗಳೂರು · ಸೂರ್ಯೋದಯ ${clock(locale, 389)}, ಸೂರ್ಯಾಸ್ತ ${clock(locale, 1072)}`, `सोमवार 7 दिसं · बेंगलुरु · सूर्योदय ${clock(locale, 389)}, सूर्यास्त ${clock(locale, 1072)}`),
      past: local('Rahu Kalam 7:54 – 9:20 AM has passed', `ರಾಹು ಕಾಲ ${clock(locale, 474)} – ${clock(locale, 560)} ಮುಗಿದಿದೆ`, `राहु काल ${clock(locale, 474)} – ${clock(locale, 560)} बीत गया`),
      note: unknown
        ? local('Fri 18 Dec, from 4:10 PM, may suit new starts. Add your birth time to see your own days.', `ಶುಕ್ರ 18 ಡಿಸೆಂ ${clock(locale, 970)}ರಿಂದ ಹೊಸ ಆರಂಭಕ್ಕೆ ಹೊಂದಬಹುದು.`, `शुक्रवार 18 दिसं, ${clock(locale, 970)} से नई शुरुआत के लिए अनुकूल हो सकता है।`)
        : local('Today may suit finishing. Your next good day for a fresh start may be Fri 18 Dec, from 4:20 PM.', `ಇಂದು ಮುಗಿಸಲು ಹೊಂದಬಹುದು. ಹೊಸ ಆರಂಭಕ್ಕೆ ಶುಕ್ರ 18 ಡಿಸೆಂ ${clock(locale, 980)}ರಿಂದ ಹೊಂದಬಹುದು.`, `आज काम पूरा करना सहज हो सकता है। नई शुरुआत के लिए शुक्रवार 18 दिसं, ${clock(locale, 980)} से अनुकूल हो सकता है।`),
    },
    sky: {
      star: local('Vishakha, then Anuradha at 3:48 PM', `ವಿಶಾಖಾ, ನಂತರ ${clock(locale, 948)}ಕ್ಕೆ ಅನುರಾಧಾ`, `विशाखा, फिर ${clock(locale, 948)} बजे अनुराधा`),
      favour: local('Steady effort toward a goal, study and finishing work. Friendships and teamwork after 3:48 PM.', 'ಗುರಿ, ಅಧ್ಯಯನ ಮತ್ತು ಬಾಕಿ ಕೆಲಸ. ನಂತರ ಸ್ನೇಹ ಮತ್ತು ತಂಡದ ಕೆಲಸ.', 'लक्ष्य, पढ़ाई और अधूरे काम। बाद में मित्रता और टीम का काम।'),
      easy: local('Big launches and signings today may benefit from more time.', 'ದೊಡ್ಡ ಆರಂಭ ಮತ್ತು ಸಹಿಗಳಿಗೆ ಹೆಚ್ಚು ಸಮಯ ಕೊಡಬಹುದು.', 'बड़ी शुरुआत और हस्ताक्षर के लिए थोड़ा और समय दे सकते हैं।'),
      tiles: [
        { label: local('Tithi', 'ತಿಥಿ', 'तिथि'), title: local('Krishna Chaturdashi', 'ಕೃಷ್ಣ ಚತುರ್ದಶಿ', 'कृष्ण चतुर्दशी'), detail: clock(locale, 253) + ' · ' + weekday(locale, 8) },
        { label: local('Yoga', 'ಯೋಗ', 'योग'), title: local('Sukarma', 'ಸುಕರ್ಮ', 'सुकर्मा'), detail: clock(locale, 486) + ' · ' + weekday(locale, 8) },
        { label: local('Karana', 'ಕರಣ', 'करण'), title: local('Vishti, then Shakuni', 'ವಿಷ್ಟಿ, ನಂತರ ಶಕುನಿ', 'विष्टि, फिर शकुनि'), detail: clock(locale, 915) },
        { label: local('Sun · Moon', 'ಸೂರ್ಯ · ಚಂದ್ರ', 'सूर्य · चंद्रमा'), title: clock(locale, 389) + ' – ' + clock(locale, 1072),
          detail: local('Moon in Scorpio from 9:20 AM', `${clock(locale, 560)}ರಿಂದ ವೃಶ್ಚಿಕದಲ್ಲಿ ಚಂದ್ರ`, `${clock(locale, 560)} से चंद्रमा वृश्चिक में`) },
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
      { date: stamp(20), title: local('Mokshada Ekadashi', 'ಮೋಕ್ಷದಾ ಏಕಾದಶಿ', 'मोक्षदा एकादशी'), detail: local('Parana on Mon 21 Dec, 6:36 – 10:23 AM.', `ಸೋಮ 21 ಡಿಸೆಂ ಪಾರಣೆ ${clock(locale, 396)} – ${clock(locale, 623)}.`, `सोमवार 21 दिसं पारण ${clock(locale, 396)} – ${clock(locale, 623)}।`) },
      { date: stamp(29), title: local('Go-gently days for you', 'ನಿಧಾನವಾಗಿ ಸಾಗಲು ದಿನಗಳು', 'हल्की गति वाले दिन'), personal: true },
      { date: '2027-02-21', title: local('Lunar eclipse', 'ಚಂದ್ರಗ್ರಹಣ', 'चंद्र ग्रहण'), detail: local('Visible from Bengaluru, peak 4:42 AM.', `ಬೆಂಗಳೂರಿನಿಂದ ಕಾಣುತ್ತದೆ, ಗರಿಷ್ಠ ${clock(locale, 282)}.`, `बेंगलुरु से दिखाई देगा, चरम ${clock(locale, 282)}।`) },
    ],
    prompts: [
      unknown ? local('How can I find my birth time?', 'ನನ್ನ ಜನ್ಮ ಸಮಯ ಹೇಗೆ ತಿಳಿಯಬಹುದು?', 'अपना जन्म समय कैसे जानूँ?')
        : local('Is Fri 18 Dec good for my new start?', 'ಶುಕ್ರ 18 ಡಿಸೆಂ ಹೊಸ ಆರಂಭಕ್ಕೆ ಹೊಂದಬಹುದೇ?', 'क्या शुक्रवार 18 दिसं नई शुरुआत के लिए अच्छा है?'),
      local('What does my Mars phase mean for work?', 'ಮಂಗಳದ ಹಂತ ಕೆಲಸಕ್ಕೆ ಏನು ಸೂಚಿಸುತ್ತದೆ?', 'मंगल का दौर काम के लिए क्या बताता है?'),
      local('How can I handle Saturn’s last phase with money?', 'ಶನಿಯ ಕೊನೆಯ ಹಂತದಲ್ಲಿ ಹಣವನ್ನು ಹೇಗೆ ನಿಭಾಯಿಸಬಹುದು?', 'शनि के अंतिम चरण में धन कैसे संभालूँ?'),
    ],
  };
}

// These scenarios exist only on the gated gallery route. Live Home never imports them.
export function sampleAreaDay(
  locale: Locale,
  area: Area | undefined,
  unknown: boolean,
  copy: (key: string) => string,
): DayViewModel {
  const c = catalogue(locale);
  const at = (hour: number, minute: number) => clock(locale, hour * 60 + minute);
  const range = (h: number, m: number, endHour: number, endMinute: number) =>
    clock(locale, h * 60 + m, (h < 12) === (endHour < 12)) + ' – ' + at(endHour, endMinute);
  const date = (day: number) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    timeZone: 'UTC', weekday: locale === 'hi' ? 'long' : 'short', month: 'short', day: 'numeric',
  }).format(new Date(Date.UTC(2026, 11, day)));
  const business = area === 'business';
  const family = area === 'family';
  const tough = area === 'tough';
  const suffix = business ? 'business' : family ? 'family' : tough ? 'tough' : 'work';
  const tithi = { en: 'Krishna Chaturdashi', kn: 'ಕೃಷ್ಣ ಚತುರ್ದಶಿ', hi: 'कृष्ण चतुर्दशी' }[locale];
  const moonStar = { en: 'Vishakha', kn: 'ವಿಶಾಖಾ', hi: 'विशाखा' }[locale];
  const nextStar = { en: 'Anuradha', kn: 'ಅನುರಾಧಾ', hi: 'अनुराधा' }[locale];
  const starChange = at(15, 48);
  const nextDay = date(family ? 10 : 9);
  const window = unknown ? range(15, 35, 17, 52) : family ? range(11, 3, 13, 36) : range(9, 20, 10, 46);
  const todayWindow = range(9, 20, 10, 45);
  const params = {
    nextDay, window, day: nextDay, days: date(9) + ', ' + date(11),
    gentleDays: date(8) + ', ' + date(10) + ', ' + date(12),
    until: starChange, time: starChange, afterTime: at(15, 35), sunset: at(17, 52),
    tithi, star: nextStar, child: 'Kabir', grownChild: 'Meera', steadyNames: 'Kabir, Meera',
    quietNames: 'Ravi', others: 'Kabir, Meera', direction: c.homeV14DirEast,
    weekday: c.homeV14WeekdayMon, rahuEnd: at(9, 20), yamaStart: at(10, 45),
    vishtiEnd: at(15, 15), satiPhase: copy('v14-sati-phase-closing'),
    counter: copy('v14-disha-counter-mon'), date: date(13),
    yama: range(10, 45, 12, 10), gulika: range(13, 36, 15, 1),
  };
  const m = (key: string, overrides: Record<string, string> = {}) =>
    fill(copy('v14-' + key), { ...params, ...overrides });
  const routine = (key: string, text: string, tone: DayAction['tone'], overrides?: Record<string, string>): DayAction => ({
    title: m('act-' + key + '-title'), detail: m('act-' + key + '-text' + text, overrides), tone,
  });
  const actions = !area ? undefined : family ? [
    { title: fill(c.homeV14FamilyRow, { name: 'Kabir', relation: c.namesSon }), detail: m('fam-child-study'), tone: 'Steady' as const },
    { title: fill(c.homeV14FamilyRow, { name: 'Meera', relation: c.meSister }), detail: m('fam-grown-marriage'), tone: 'Steady' as const },
    { title: fill(c.homeV14FamilyRow, { name: 'Ravi', relation: c.mePartner }), detail: m('fam-quiet'), tone: 'Take care' as const },
    { title: c.homeV14FamilySelf, detail: m('fam-self'), tone: 'Steady' as const },
  ] : business ? [
    routine('biz-client', '-later', 'another'), routine('biz-collect', '', 'Steady'),
    routine('biz-trip', '', 'another'), routine('biz-sign', '', 'another'), routine('biz-purchase', '', 'another'),
  ] : tough ? [
    routine('tough-doctor', '', 'Steady', { window: todayWindow, afterTime: at(10, 45) }),
    routine('tough-followup', '', 'Steady', { window: todayWindow }), routine('tough-hard', '', 'Steady'),
    routine('tough-rest', '', 'Steady'), routine('tough-big', '', 'another'),
  ] : [
    routine('work-talk', unknown ? '-nostar' : '-later', unknown ? 'Steady' : 'another'),
    routine('work-interview', unknown ? '-nostar' : '-later', unknown ? 'Steady' : 'another'),
    routine('work-finish', unknown ? '-nostar' : '', 'Steady'),
    routine('work-bigstep', unknown ? '-nostar' : '', 'another'),
  ];
  const general = unknown || !area;
  const practiceArea = general ? 'generic' : suffix;
  const deityKey = general || suffix === 'work' || tough ? 'shiva' : business ? 'ganesha-shiva' : 'family';
  const mantra = m('mantra-shiva');
  const practices = [
    { title: m('rem-deity-' + deityKey), detail: m('rem-deity-' + deityKey + '-body' + (deityKey === 'shiva' ? '-' + practiceArea : '')) },
    { title: m('rem-mantra-title' + (!general && family ? '-together' : ''), { mantra, count: '11' }),
      detail: m('rem-mantra-body-sunrise-before') },
    { title: m('rem-kind-' + practiceArea), detail: m('rem-kind-' + practiceArea + '-body') },
    { title: m('rem-food-' + practiceArea), detail: m('rem-food-' + practiceArea + '-body') },
    { title: m('rem-habit-' + (!general && (business || tough) ? suffix : 'lamp')),
      detail: m('rem-habit-' + (!general && (business || tough || family) ? suffix + '-body' : 'lamp-body-' + (general ? 'plain' : 'birds'))) },
  ];
  const timeRow = (id: string, key: string, time: string, tone: NonNullable<WindowRow['tone']>, current = false): WindowRow =>
    ({ id, title: m('time-' + key + '-title'), detail: m('time-' + key + '-text'), time, tone, current });
  const rows = [
    timeRow('now', family ? 'fam-school' : tough ? 'tough-slow' : business ? 'biz-hold' : 'wait',
      range(7, 54, 9, 20), 'Take care', true),
    timeRow('routine', family ? 'fam-doctor' : tough ? 'tough-easy' : business ? 'biz-back' : 'routine',
      family || tough ? todayWindow : range(9, 20, 15, 15), 'Steady'),
    timeRow('later', unknown ? 'better' : family ? 'fam-light' : tough ? 'tough-light' : 'gentle',
      range(15, unknown ? 35 : 48, 17, 52), unknown || family ? 'Steady' : 'Take care'),
  ];
  const choghadiya = [
    ['Amrit', 'VeryGood', 6, 29], ['Kaal', 'Care', 7, 54], ['Shubh', 'Good', 9, 20], ['Rog', 'Care', 10, 45],
    ['Udveg', 'Care', 12, 10], ['Chal', 'Moving', 13, 36], ['Labh', 'Trade', 15, 1], ['Amrit', 'VeryGood', 16, 27],
  ] as const;
  const questionKeys = business ? ['biz-launch', 'biz-sign', 'biz-cash'] : family ? ['fam-marriage', 'fam-exams', 'fam-naming']
    : tough ? ['tough-ease', 'tough-delay', 'tough-steady'] : area ? ['work-change', 'work-appraisal', 'work-pressure']
      : ['low-moon', 'low-start', 'low-amavasya'];
  const model = sampleToday(locale, unknown);
  return {
    ...model,
    area, unknown, lowData: !area, city: { en: 'Bengaluru', kn: 'ಬೆಂಗಳೂರು', hi: 'बेंगलुरु' }[locale],
    moment: at(8, 40),
    nowTimes: {
      hora: fill(c.homeFigTill, { name: c.chartJupiter, time: at(9, 20) }),
      choghadiya: fill(c.homeFigTill, { name: c.homeV14ChogKaal, time: at(9, 20) }),
      star: moonStar, rahu: range(7, 54, 9, 20), next: window,
    },
    panchangRows: [
      { label: c.homeFigSunTimes, value: at(6, 29) + ' · ' + at(17, 52) },
      { label: c.homeTithi, value: tithi },
      { label: c.homeV14PanchangStar, value: moonStar },
      { label: c.panRahu, value: range(7, 54, 9, 20) },
    ],
    sadeSati: tough ? { title: m('sati-phase-closing'), detail: m('tough-hold') } : undefined,
    chips: [tithi],
    day: {
      tone: 'Steady',
      ai: area ? model.day?.ai : undefined,
      verdict: m(!area ? 'low-answer' : unknown ? 'work-answer-steady' : area === 'work' ? 'work-answer-later' : suffix + '-answer',
        tough ? { window: todayWindow } : undefined),
      why: m(!area ? 'low-why' : unknown ? 'work-why-nostar' : area === 'work' ? 'work-why-later' : suffix + '-why',
        { unknownLine: c.homeV14NextWindowGeneral }),
    },
    hold: m(!area ? 'low-hold' : area === 'work' && !unknown ? 'work-sub-later' : suffix + '-hold'),
    actions, practices, practiceWhy: m('rem-why-' + (!area ? 'low' : unknown ? 'unknown' : suffix)),
    times: area ? { rise: at(6, 29), set: at(17, 52), now: 19, rows, full: rows,
      note: family ? m('time-foot-amavasya') : fill(c.homeV14NextWindow, params) } : undefined,
    hora: area ? { line: tough ? fill(c.homeV14HoraLeftOut, { planet: c.chartMoon, range: range(13, 7, 14, 4) })
      : fill(c.homeV14HoraLine, { planet: family ? c.chartVenus : business ? c.chartMercury : c.chartSun,
        range: family ? range(11, 13, 12, 10) : range(10, 17, 11, 13),
        use: m('hora-' + (family ? 'venus-family' : business ? 'mercury-trade' : 'sun-routine')) }), leftOut: tough } : undefined,
    keepClear: area && !tough ? fill(family ? c.homeV14KeepClearCeremony : c.homeV14KeepClear,
      { first: range(12, 33, 13, 19), second: range(14, 50, 15, 35) }) : undefined,
    choghadiya: choghadiya.map(([name, label, hour, minute]) => ({ name, label, time: at(hour, minute) })),
    sky: { tiles: [
      { label: c.homeV14PanchangTithi, title: tithi, detail: fill(c.homeV14PanchangTill, { time: at(4, 13) }) },
      { label: c.homeV14PanchangStar, title: fill(c.homeV14PanchangStarChange, { star: moonStar, next: nextStar }), detail: starChange },
      { label: c.homeV14PanchangYoga, title: { en: 'Sukarma', kn: 'ಸುಕರ್ಮ', hi: 'सुकर्मा' }[locale], detail: at(8, 6) },
      { label: c.homeV14PanchangKarana, title: { en: 'Vishti → Shakuni', kn: 'ವಿಷ್ಟಿ → ಶಕುನಿ', hi: 'विष्टि → शकुनि' }[locale], detail: at(15, 15) },
      { label: c.homeV14PanchangWeekday, title: fill(c.homeV14PanchangWeekdayLord, { weekday: c.homeV14WeekdayMon, planet: c.chartMoon }) },
      { label: c.homeV14PanchangDirection, title: fill(c.homeV14PanchangAvoidDir, { direction: c.homeV14DirEast }),
        detail: fill(c.homeV14PanchangTradRule, { weekday: c.homeV14WeekdayMon }) },
    ] },
    weekNote: area ? m('week-note-' + (unknown ? 'work-nostar' : business ? 'business-mercury' : suffix)) : undefined,
    week: area ? Array.from({ length: 7 }, (_, i) => ({
      date: '2026-12-' + String(i + 7).padStart(2, '0'),
      day: new Intl.DateTimeFormat(locale, { weekday: locale === 'hi' ? 'long' : 'short', timeZone: 'UTC' }).format(Date.UTC(2026, 11, i + 7)),
      number: new Intl.NumberFormat(locale).format(i + 7), today: i === 0,
      tone: i === 1 ? 'Take care' : i === 2 || i === 4 ? 'Supportive' : 'Steady',
    })) : undefined,
    periods: general ? undefined : model.periods,
    shifts: area ? model.shifts : undefined,
    prompts: questionKeys.map(key => m('ask-q-' + key)),
    askHint: m('ask-hint-' + (area ?? 'low')),
  };
}
