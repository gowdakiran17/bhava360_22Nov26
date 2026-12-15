import type { Locale } from './index';

const labels = {
  en: {
    label: 'Solar year',
    years: 'Prabhava Vibhava Shukla Pramoda Prajapati Angirasa Shrimukha Bhava Yuva Dhata Ishvara Bahudhanya Pramathi Vikrama Vrisha Chitrabhanu Svabhanu Tarana Parthiva Vyaya Sarvajit Sarvadhari Virodhi Vikriti Khara Nandana Vijaya Jaya Manmatha Durmukhi Hevilambi Vilambi Vikari Sharvari Plava Shubhakrit Shobhakrit Krodhi Vishvavasu Parabhava Plavanga Kilaka Saumya Sadharana Virodhikrit Paridhavi Pramadi Ananda Rakshasa Nala Pingala Kalayukti Siddharthi Raudra Durmati Dundubhi Rudhirodgari Raktakshi Krodhana Akshaya'.split(' '),
    seasons: 'Vasanta Grishma Varsha Sharad Hemanta Shishira'.split(' '),
    ayana: 'Uttarayana Dakshinayana'.split(' '),
  },
  kn: {
    label: 'ಸೌರ ಸಂವತ್ಸರ',
    years: 'ಪ್ರಭವ ವಿಭವ ಶುಕ್ಲ ಪ್ರಮೋದ ಪ್ರಜಾಪತಿ ಅಂಗೀರಸ ಶ್ರೀಮುಖ ಭವ ಯುವ ಧಾತೃ ಈಶ್ವರ ಬಹುಧಾನ್ಯ ಪ್ರಮಾಥಿ ವಿಕ್ರಮ ವೃಷ ಚಿತ್ರಭಾನು ಸ್ವಭಾನು ತಾರಣ ಪಾರ್ಥಿವ ವ್ಯಯ ಸರ್ವಜಿತ್ ಸರ್ವಧಾರಿ ವಿರೋಧಿ ವಿಕೃತಿ ಖರ ನಂದನ ವಿಜಯ ಜಯ ಮನ್ಮಥ ದುರ್ಮುಖಿ ಹೇವಿಲಂಬಿ ವಿಲಂಬಿ ವಿಕಾರಿ ಶಾರ್ವರಿ ಪ್ಲವ ಶುಭಕೃತ್ ಶೋಭಕೃತ್ ಕ್ರೋಧಿ ವಿಶ್ವಾವಸು ಪರಾಭವ ಪ್ಲವಂಗ ಕೀಲಕ ಸೌಮ್ಯ ಸಾಧಾರಣ ವಿರೋಧಿಕೃತ್ ಪರಿಧಾವಿ ಪ್ರಮಾದಿ ಆನಂದ ರಾಕ್ಷಸ ನಲ ಪಿಂಗಳ ಕಾಳಯುಕ್ತಿ ಸಿದ್ಧಾರ್ಥಿ ರೌದ್ರ ದುರ್ಮತಿ ದುಂದುಭಿ ರುಧಿರೋದ್ಗಾರಿ ರಕ್ತಾಕ್ಷಿ ಕ್ರೋಧನ ಅಕ್ಷಯ'.split(' '),
    seasons: 'ವಸಂತ ಗ್ರೀಷ್ಮ ವರ್ಷಾ ಶರದ್ ಹೇಮಂತ ಶಿಶಿರ'.split(' '),
    ayana: 'ಉತ್ತರಾಯಣ ದಕ್ಷಿಣಾಯನ'.split(' '),
  },
  hi: {
    label: 'सौर संवत्सर',
    years: 'प्रभव विभव शुक्ल प्रमोद प्रजापति अंगिरस श्रीमुख भव युवा धाता ईश्वर बहुधान्य प्रमाथी विक्रम वृष चित्रभानु स्वभानु तारण पार्थिव व्यय सर्वजित सर्वधारी विरोधी विकृति खर नंदन विजय जय मन्मथ दुर्मुखी हेविलंबी विलंबी विकारी शार्वरी प्लव शुभकृत शोभकृत क्रोधी विश्वावसु पराभव प्लवंग कीलक सौम्य साधारण विरोधिकृत परिधावी प्रमादी आनंद राक्षस नल पिंगल कालयुक्ति सिद्धार्थी रौद्र दुर्मति दुंदुभि रुधिरोद्गारी रक्ताक्षी क्रोधन अक्षय'.split(' '),
    seasons: 'वसंत ग्रीष्म वर्षा शरद हेमंत शिशिर'.split(' '),
    ayana: 'उत्तरायण दक्षिणायन'.split(' '),
  },
};

export function solarLabels(cycle: { year: number; season: number; northward: boolean } | null, locale: Locale) {
  if (!cycle) return null;
  const c = labels[locale];
  return [c.label + ' · ' + c.years[cycle.year], c.seasons[cycle.season], c.ayana[cycle.northward ? 0 : 1]].join(' · ');
}
