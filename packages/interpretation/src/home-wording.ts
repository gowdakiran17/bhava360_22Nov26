import type { Locale } from './period-copy';

// Localized presentation copy keyed by the original Home message identifier.
const wording: Record<string, Partial<Record<Locale, string>>> = {
  "v14-rem-habit-sun-body": {
    "hi": "{sunrise} के आसपास आप बाहर या खिड़की के पास बैठ सकते हैं। सीधे सूरज की ओर देखना आँखों के लिए हानिकारक है।"
  },
  "v14-rem-habit-tue-body": {
    "hi": "तबीयत ठीक हो तभी आप यह कर सकते हैं। अस्वस्थ हों तो छोड़ सकते हैं। थोड़ा ही काफ़ी है।"
  },
  "v14-rem-habit-wed": {
    "hi": "आप शांति से कुछ पंक्तियाँ पढ़ या लिख सकते हैं",
    "kn": "ನೀವು ಶಾಂತವಾಗಿ ಕೆಲವು ಸಾಲುಗಳನ್ನು ಓದಬಹುದು ಅಥವಾ ಬರೆಯಬಹುದು"
  },
  "v14-rem-habit-thu": {
    "hi": "आप आज सीखी हुई एक बात लिख सकते हैं",
    "kn": "ಇಂದು ಕಲಿತ ಒಂದು ವಿಷಯವನ್ನು ಬರೆಯಬಹುದು"
  },
  "v14-rem-habit-fri": {
    "hi": "आप घर का एक छोटा कोना सँवार सकते हैं",
    "kn": "ಮನೆಯ ಒಂದು ಸಣ್ಣ ಜಾಗವನ್ನು ಅಚ್ಚುಕಟ್ಟಾಗಿ ಮಾಡಬಹುದು"
  },
  "v14-rem-habit-tough-sati-rising": {
    "hi": "इस हफ़्ते आप रोज़ एक ही समय पर सोने की कोशिश कर सकते हैं"
  },
  "v14-work-hold": {
    "en": "You can finish open tasks and follow up today. A resignation, an offer or a pay discussion may benefit from more time.",
    "kn": "ಇಂದು ಬಾಕಿ ಕೆಲಸ ಮುಗಿಸಿ ಹಿಂದಿನ ಮಾತುಕತೆಯನ್ನು ಮುಂದುವರಿಸಬಹುದು. ರಾಜೀನಾಮೆ, ಉದ್ಯೋಗದ ಒಪ್ಪಂದ ಅಥವಾ ವೇತನದ ಚರ್ಚೆಗೆ ಇನ್ನಷ್ಟು ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಬಹುದು.",
    "hi": "आज आप अधूरे काम पूरे कर सकते हैं। इस्तीफ़े, नौकरी के प्रस्ताव या वेतन पर चर्चा के लिए थोड़ा और समय ले सकते हैं।"
  },
  "v14-work-why-nostar": {
    "kn": "{unknownLine} ಇಂದಿನ ತಿಥಿ ({tithi}) ಬಾಕಿ ಕೆಲಸ ಮುಗಿಸಲು ಅನುಕೂಲವಾಗಬಹುದು. ಜನನ ಸಮಯ ಸೇರಿಸಿದರೆ ನಿಮ್ಮ ನಕ್ಷತ್ರದ ಮಾಹಿತಿಯೂ ಸಿಗಬಹುದು.",
    "hi": "{unknownLine} आज की तिथि ({tithi}) अधूरे काम पूरे करने में सहायक हो सकती है। जन्म समय जोड़ने पर अपने नक्षत्र की जानकारी भी मिल सकती है।"
  },
  "v14-business-answer": {
    "hi": "आज आप बकाया भुगतान के बारे में बात कर सकते हैं। बड़े फ़ैसलों के लिए थोड़ा और समय ले सकते हैं।"
  },
  "v14-family-answer": {
    "en": "Today may suit the children's studies. First meetings and ceremonies can wait for another day.",
    "kn": "ಇಂದು ಮಕ್ಕಳ ಓದಿಗೆ ಗಮನ ಕೊಡಬಹುದು. ಮೊದಲ ಭೇಟಿ ಮತ್ತು ಸಮಾರಂಭಗಳಿಗೆ ಮತ್ತೊಂದು ದಿನ ಪರಿಗಣಿಸಬಹುದು.",
    "hi": "आज बच्चों की पढ़ाई पर ध्यान दे सकते हैं। पहली मुलाक़ात और समारोह के लिए कोई और दिन देख सकते हैं।"
  },
  "v14-tough-answer": {
    "en": "You can take a small step during {window} on something you have been putting off.",
    "kn": "ನೀವು ಮುಂದೂಡುತ್ತಿದ್ದ ಕೆಲಸವನ್ನು {window} ಸಮಯದಲ್ಲಿ ಸಣ್ಣ ಹೆಜ್ಜೆಯಿಂದ ಆರಂಭಿಸಬಹುದು."
  },
  "v14-tough-hold": {
    "hi": "{until} के बाद आप काम कम करके शाम को थोड़ा आराम कर सकते हैं।"
  },
  "v14-low-answer": {
    "en": "You can follow your usual routine and finish open tasks.",
    "hi": "आज आप रोज़ के काम और अधूरे काम पूरे कर सकते हैं।"
  },
  "v14-low-hold": {
    "en": "You can choose a topic below for guidance on work, family or business.",
    "kn": "ಕೆಲಸ, ಕುಟುಂಬ ಅಥವಾ ವ್ಯಾಪಾರದ ಬಗ್ಗೆ ತಿಳಿಯಲು ಕೆಳಗೆ ವಿಷಯ ಆರಿಸಬಹುದು.",
    "hi": "काम, परिवार या व्यापार के बारे में जानने के लिए नीचे विषय चुन सकते हैं।"
  },
  "v14-low-why": {
    "kn": "ಇದು ತಿಥಿಯ ಸಾಮಾನ್ಯ ವಿವರಣೆ. ನಿಮ್ಮ ವಿವರಗಳು ಲಭ್ಯವಾದಾಗ ನಕ್ಷತ್ರ ಮತ್ತು ಚಂದ್ರನ ಬಗ್ಗೆ ತಿಳಿಯಬಹುದು.",
    "hi": "यह तिथि की सामान्य जानकारी है। आपके विवरण मिलने पर नक्षत्र और चंद्रमा की जानकारी भी मिल सकती है।"
  },
  "v14-act-work-talk-title": {
    "hi": "मैनेजर से बातचीत"
  },
  "v14-act-work-talk-text": {
    "hi": "{window} में आप अपने पूरे किए हुए काम से बातचीत शुरू कर सकते हैं।"
  },
  "v14-act-work-interview-text": {
    "en": "You can aim for {window}. Short calls may suit the time after {until}.",
    "kn": "{window} ಸಮಯದಲ್ಲಿ ಕರೆ ಮಾಡಬಹುದು. {until} ನಂತರ ಚುಟುಕಾಗಿ ಮಾತನಾಡಬಹುದು.",
    "hi": "आप {window} में बात कर सकते हैं। {until} के बाद छोटी कॉल बेहतर हो सकती है।"
  },
  "v14-act-work-interview-text-nostar": {
    "en": "You can try {window}. Adding a birth time can make this more personal.",
    "kn": "{window} ಸಮಯದಲ್ಲಿ ಕರೆ ಮಾಡಬಹುದು. ಜನನ ಸಮಯ ಸೇರಿಸಿದರೆ ವೈಯಕ್ತಿಕ ಮಾಹಿತಿ ಸಿಗಬಹುದು.",
    "hi": "आप {window} में बात कर सकते हैं। जन्म समय जोड़ने पर व्यक्तिगत जानकारी मिल सकती है।"
  },
  "v14-act-biz-trip-text": {
    "en": "You can consider {nextDay} from {time}, or today after {afterTime}. Some traditions associate {weekday} travel towards {direction} with {counter}."
  },
  "v14-act-tough-doctor-text": {
    "en": "Your doctor's advice comes first. For routine visits, {window} may suit you.",
    "hi": "डॉक्टर की सलाह सबसे पहले है। सामान्य मुलाक़ात के लिए {window} ठीक हो सकता है।"
  },
  "v14-act-tough-followup-title": {
    "hi": "लंबित काम की जानकारी"
  },
  "v14-act-tough-followup-text": {
    "kn": "{window} ಸಮಯದಲ್ಲಿ ಕರೆ ಮಾಡಬಹುದು ಅಥವಾ ಸಂದೇಶ ಕಳುಹಿಸಬಹುದು. ಕಾಗದಪತ್ರದ ಕೆಲಸ ಮುಂದುವರಿಯಬಹುದು.",
    "hi": "{window} में आप फ़ोन कर सकते हैं या लिख सकते हैं। काग़ज़ी काम आगे बढ़ सकता है।"
  },
  "v14-act-tough-hard-text": {
    "en": "A short, calm conversation may be easier this morning than tonight.",
    "hi": "आज रात की तुलना में सुबह छोटी और शांत बातचीत आसान हो सकती है।"
  },
  "v14-act-tough-big-text": {
    "en": "You can give this a few days. {nextDay} may be a good time to revisit it.",
    "hi": "आप कुछ दिन रुक सकते हैं। {nextDay} को फिर विचार कर सकते हैं।"
  },
  "v14-time-wait-text": {
    "hi": "राहुकाल में सामान्य संदेशों तक सीमित रह सकते हैं"
  },
  "v14-time-fam-doctor-text": {
    "en": "Routine appointments may fit here.",
    "hi": "सामान्य मुलाक़ात के लिए यह समय ठीक हो सकता है।"
  },
  "v14-time-tough-slow-title": {
    "hi": "आराम का समय"
  },
  "v14-time-foot-star-short": {
    "hi": "{time} के बाद आप काम कम रख सकते हैं।"
  },
  "v14-rem-kind-work": {
    "kn": "ಮಾರ್ಗದರ್ಶಕರಿಗೆ ಧನ್ಯವಾದ ಹೇಳಬಹುದು ಅಥವಾ ಕಿರಿಯರಿಗೆ ನೆರವಾಗಬಹುದು",
    "hi": "आप किसी मार्गदर्शक को धन्यवाद दे सकते हैं या किसी नए सहकर्मी की मदद कर सकते हैं"
  },
  "v14-rem-kind-business": {
    "en": "You can share a little of today's first earnings",
    "hi": "आज की पहली कमाई का छोटा हिस्सा बाँट सकते हैं"
  },
  "v14-rem-kind-family": {
    "kn": "ಇಂದು ಸಂಜೆ ಹಿರಿಯರಿಗೆ ಅಥವಾ ಸ್ನೇಹಿತರಿಗೆ ಕರೆ ಮಾಡಬಹುದು",
    "hi": "आज शाम किसी बड़े या दोस्त को फ़ोन कर सकते हैं"
  },
  "v14-rem-kind-tough": {
    "hi": "आप पक्षियों को दाना या किसी ज़रूरतमंद को भोजन दे सकते हैं"
  },
  "v14-rem-kind-unknown": {
    "kn": "ಕಿರಿಯರಿಗೆ ಅಥವಾ ಶ್ರಮಜೀವಿಗಳಿಗೆ ನೆರವಾಗಬಹುದು",
    "hi": "आप किसी नए सहकर्मी या श्रमिक की मदद कर सकते हैं"
  },
  "v14-rem-kind-unknown-body": {
    "hi": "सेवा अपनी इच्छा से कर सकते हैं। कुछ परंपराएँ इसे शनि के लंबे चक्र से जोड़ती हैं।"
  },
  "v14-rem-food-work-body": {
    "kn": "ಸೋಮವಾರದ ಉಪವಾಸ ಐಚ್ಛಿಕ. ಆರೋಗ್ಯ ಸರಿಯಿಲ್ಲದಿದ್ದರೆ ಅಥವಾ ನಿಮಗೆ ಸೂಕ್ತವಲ್ಲದಿದ್ದರೆ ಅದನ್ನು ಬಿಡಬಹುದು.",
    "hi": "सोमवार का व्रत वैकल्पिक है। तबीयत ठीक न हो या व्रत अनुकूल न हो तो इसे छोड़ सकते हैं।"
  },
  "v14-rem-food-business-body": {
    "en": "A light lunch before a discussion may feel comfortable. Monday fasting is optional and can be skipped if you are unwell or it does not suit you.",
    "kn": "ಮಾತುಕತೆಗೆ ಮೊದಲು ಹಗುರವಾದ ಊಟ ಮಾಡಬಹುದು. ಸೋಮವಾರದ ಉಪವಾಸ ಐಚ್ಛಿಕ. ಆರೋಗ್ಯ ಸರಿಯಿಲ್ಲದಿದ್ದರೆ ಅಥವಾ ನಿಮಗೆ ಸೂಕ್ತವಲ್ಲದಿದ್ದರೆ ಬಿಡಬಹುದು.",
    "hi": "बातचीत से पहले हल्का खाना ले सकते हैं। सोमवार का व्रत वैकल्पिक है। तबीयत ठीक न हो या व्रत अनुकूल न हो तो इसे छोड़ सकते हैं।"
  },
  "v14-rem-food-generic-body": {
    "kn": "ಉಪವಾಸ ಐಚ್ಛಿಕ. ಆರೋಗ್ಯ ಸರಿಯಿಲ್ಲದಿದ್ದರೆ ಅಥವಾ ನಿಮಗೆ ಸೂಕ್ತವಲ್ಲದಿದ್ದರೆ ಅದನ್ನು ಬಿಡಬಹುದು.",
    "hi": "व्रत वैकल्पिक है। तबीयत ठीक न हो या व्रत अनुकूल न हो तो इसे छोड़ सकते हैं।"
  },
  "v14-rem-habit-tough-body": {
    "hi": "शाम को आप दीया जलाकर कुछ देर शांति से बैठ सकते हैं और जल्दी आराम कर सकते हैं।"
  },
  "v14-rem-why-unknown": {
    "hi": "ये वैकल्पिक अभ्यास वार, तिथि और चंद्र राशि पर आधारित हैं। जन्म समय जोड़ने पर नक्षत्र और दशा से जुड़े अभ्यास भी दिख सकते हैं। सभी निःशुल्क हैं।"
  },
  "v14-up-gentle-work": {
    "en": "{range}. You can leave room in your work schedule.",
    "hi": "{range}। काम के बीच थोड़ा खाली समय रख सकते हैं।"
  },
  "v14-up-gentle-tough": {
    "en": "{range}. You can make time for rest.",
    "kn": "{range}. ವಿಶ್ರಾಂತಿಗೆ ಸಮಯ ಮೀಸಲಿಡಬಹುದು."
  },
  "v14-ask-hint-work": {
    "en": "Questions about work, your manager or an interview…"
  },
  "v14-ask-hint-business": {
    "en": "Questions about deals, money or a launch…"
  },
  "v14-ask-hint-family": {
    "en": "Questions about children or family plans…"
  },
  "v14-ask-hint-tough": {
    "en": "What's on your mind?"
  },
  "v14-ask-hint-low": {
    "en": "Questions about your day…"
  },
  "v14-work-answer-later": {
    "en": "Today may suit finishing tasks. You can revisit important conversations on {nextDay}.",
    "kn": "ಇಂದು ಬಾಕಿ ಕೆಲಸ ಮುಗಿಸಬಹುದು. ಮುಖ್ಯ ಮಾತುಕತೆಗೆ {nextDay} ಸೂಕ್ತವಾಗಬಹುದು.",
    "hi": "आज अधूरे काम पूरे कर सकते हैं। अहम बातचीत के लिए {nextDay} बेहतर हो सकता है।"
  },
  "v14-act-work-talk-text-later": {
    "hi": "आप {nextDay} को {window} में अपने पूरे किए काम से बातचीत शुरू कर सकते हैं।"
  },
  "v14-act-work-talk-text-nostar": {
    "hi": "{window} में आप अपने पूरे किए काम से बातचीत शुरू कर सकते हैं।"
  },
  "v14-act-work-interview-text-later": {
    "en": "The same time on {nextDay} may suit a call. Today's calls can focus on routine matters.",
    "hi": "{nextDay} का वही समय कॉल के लिए ठीक हो सकता है। आज रोज़मर्रा की बातें कर सकते हैं।"
  },
  "v14-fam-quiet": {
    "en": "You can leave some free time and let others take the lead.",
    "hi": "आज आप कुछ समय खाली रख सकते हैं और दूसरों को पहल करने दे सकते हैं।"
  },
  "v14-time-gentle-title": {
    "hi": "थोड़ा विराम"
  },
  "v14-time-tough-light-text": {
    "en": "A walk, family time or an early dinner may suit you."
  },
  "v14-rem-food-unknown-body": {
    "kn": "ಸೋಮವಾರದ ಉಪವಾಸ ಐಚ್ಛಿಕ. ಆರೋಗ್ಯ ಸರಿಯಿಲ್ಲದಿದ್ದರೆ ಅಥವಾ ನಿಮಗೆ ಸೂಕ್ತವಲ್ಲದಿದ್ದರೆ ಅದನ್ನು ಬಿಡಬಹುದು.",
    "hi": "सोमवार का व्रत वैकल्पिक है। तबीयत ठीक न हो या व्रत अनुकूल न हो तो इसे छोड़ सकते हैं।"
  },
  "v14-up-gentle-business": {
    "en": "{range}. You can double-check larger payments.",
    "hi": "{range}। आप बड़े भुगतान की जानकारी दोबारा जाँच सकते हैं।"
  },
  "v14-act-money-purchase-title": {
    "en": "A planned purchase",
    "kn": "ಯೋಜಿಸಿದ ಖರೀದಿ",
    "hi": "तय खरीदारी"
  },
  "v14-act-money-budget-title": {
    "hi": "बजट की समीक्षा"
  },
  "v14-act-money-compare-title": {
    "hi": "खर्च और शर्तों की तुलना"
  },
  "v14-act-love-talk-title": {
    "en": "Time for an important conversation",
    "kn": "ಮುಖ್ಯ ಮಾತುಕತೆಗೆ ಸಮಯ",
    "hi": "अहम बातचीत के लिए समय"
  },
  "v14-act-love-check-title": {
    "en": "A conversation with someone close"
  },
  "v14-act-love-plans-title": {
    "hi": "साझी योजना की समीक्षा"
  },
  "v14-study-hold": {
    "hi": "आप पुराने विषय दोहरा सकते हैं या अगली बार पढ़ने का समय तय कर सकते हैं।"
  },
  "v14-act-study-start-title": {
    "en": "A new study task",
    "hi": "पढ़ाई का नया काम"
  },
  "v14-act-study-review-title": {
    "kn": "ಹಿಂದಿನ ಪಾಠಗಳ ಪುನರಾವರ್ತನೆ",
    "hi": "पुराने विषयों की दोहराई"
  },
  "v14-act-study-plan-title": {
    "en": "Your next study session",
    "kn": "ಮುಂದಿನ ಅಧ್ಯಯನದ ಯೋಜನೆ"
  },
  "v14-act-health-prepare-title": {
    "en": "Questions for your doctor",
    "kn": "ವೈದ್ಯರನ್ನು ಕೇಳುವ ಪ್ರಶ್ನೆಗಳು",
    "hi": "डॉक्टर से पूछने के सवाल"
  },
  "v14-act-health-notes-title": {
    "hi": "अगली मुलाक़ात के लिए नोट्स"
  },
  "v14-act-health-plan-title": {
    "hi": "डॉक्टर की सलाह पर नज़र"
  }
};

export function homeWording(key: string, locale: Locale, original: string) {
  return wording[key]?.[locale] ?? original;
}
