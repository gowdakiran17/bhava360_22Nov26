import type { Locale } from './index';

export const horaryCopy = {
  en: {
    title: 'Prashna', kp: 'KP', number: 'Choose a number from 1 to 249',
    place: 'This reading uses the time you ask and the location shown here.',
    action: 'Ask now', unavailable: 'There is no reading for this question right now.',
    questions: {
      job: 'What can I consider about this job application?',
      exam: 'What can I focus on for this exam?',
      marriage: 'What can I consider about this marriage proposal?',
      'lost-item': 'What can help me look for a misplaced item?',
    },
  },
  kn: {
    title: 'ಪ್ರಶ್ನ ಶಾಸ್ತ್ರ', kp: 'ಕೆಪಿ', number: '1 ರಿಂದ 249 ರವರೆಗೆ ಒಂದು ಸಂಖ್ಯೆ ಆರಿಸಿ',
    place: 'ಈ ಓದಿಗೆ ನೀವು ಪ್ರಶ್ನೆ ಕೇಳುವ ಸಮಯ ಮತ್ತು ಇಲ್ಲಿ ತೋರಿಸಿರುವ ಸ್ಥಳವನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
    action: 'ಈಗ ಕೇಳಿ', unavailable: 'ಈ ಪ್ರಶ್ನೆಗೆ ಸದ್ಯಕ್ಕೆ ಓದು ಲಭ್ಯವಿಲ್ಲ.',
    questions: {
      job: 'ಈ ಉದ್ಯೋಗ ಅರ್ಜಿಯ ಬಗ್ಗೆ ನಾನು ಏನು ಪರಿಗಣಿಸಬಹುದು?',
      exam: 'ಈ ಪರೀಕ್ಷೆಗೆ ನಾನು ಯಾವುದರ ಮೇಲೆ ಗಮನ ಹರಿಸಬಹುದು?',
      marriage: 'ಈ ವಿವಾಹ ಪ್ರಸ್ತಾಪದ ಬಗ್ಗೆ ನಾನು ಏನು ಪರಿಗಣಿಸಬಹುದು?',
      'lost-item': 'ಕಳೆದುಹೋದ ವಸ್ತುವನ್ನು ಹುಡುಕಲು ಯಾವುದು ಸಹಾಯ ಮಾಡಬಹುದು?',
    },
  },
  hi: {
    title: 'प्रश्न ज्योतिष', kp: 'केपी', number: '1 से 249 के बीच एक संख्या चुनें',
    place: 'इस आकलन में प्रश्न पूछने का समय और यहाँ दिखाया गया स्थान इस्तेमाल होता है।',
    action: 'अभी पूछें', unavailable: 'इस प्रश्न का आकलन अभी उपलब्ध नहीं है।',
    questions: {
      job: 'इस नौकरी के आवेदन के बारे में किन बातों पर विचार करूँ?',
      exam: 'इस परीक्षा के लिए किन बातों पर ध्यान दूँ?',
      marriage: 'इस विवाह प्रस्ताव के बारे में किन बातों पर विचार करूँ?',
      'lost-item': 'खोई हुई चीज़ ढूँढने में क्या मदद मिल सकती है?',
    },
  },
};

export type HoraryTopic = keyof typeof horaryCopy.en.questions;
export function horaryQuestion(locale: Locale, category: HoraryTopic, number?: number) {
  const c = horaryCopy[locale];
  const prefix = number === undefined ? c.title : c.kp + ' ' + number;
  return prefix + ' · ' + c.questions[category];
}
