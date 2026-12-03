export const engine = 'jyotish-engine 0.4.2';
export const pack = 'kb-pack 2026-11-28';
export const ephemeris = 'Swiss Ephemeris 2.10';
export const pin = [engine, pack, ephemeris, 'Lahiri', 'mean node'].join(' · ');
export const clock = 'Thu 3 Dec 2026, 9:40 AM IST';

export const users = [
  ['Asha', 'Bengaluru', 'English', '+91 98xxx xx210', 3, 3, '9:12 AM', 'Member'],
  ['Ravi', 'Mysuru', 'Kannada', '+91 97xxx xx442', 1, 1, 'Yesterday', 'Member'],
  ['Meera', 'Hubballi', 'English', '+91 96xxx xx118', 2, 5, '8:03 AM', 'Member'],
  ['Kabir', 'Pune', 'Hindi', '+91 99xxx xx673', 1, 0, '30 Nov', 'Tester'],
  ['Dev', 'Chennai', 'English', '+91 94xxx xx805', 1, 2, '1 Dec', 'Member'],
] as const;

export const profiles = [
  ['Asha', 'You · 20 Jan 1999, 2:00 PM · Bengaluru'],
  ['Ravi', 'Partner · 14 Mar 1996, 7:15 AM · Mysuru'],
  ['Meera', 'Sister · 5 Aug 2001, 11:40 AM · Hubballi'],
];

export const activity = [
  ['9:12 AM', 'Asked “Is 14 Dec good for buying a car?”'],
  ['Yesterday', 'Opened Planner · vehicle dates'],
  ['Yesterday', 'Read Home · Week tab'],
  ['30 Nov', 'Added family profile Meera'],
];

export const brands = [
  ['Cars', 'Toyota', 'To', 'Uttara Phalguni', '2', 'Virgo'],
  ['Cars', 'Honda', 'Ho', 'Pushya', '3', 'Cancer'],
  ['Cars', 'Hyundai', 'Ha', 'Punarvasu', '3', 'Gemini'],
  ['Cars', 'Maruti', 'Ma', 'Magha', '1', 'Leo'],
  ['Cars', 'Tata', 'Ṭa', 'Swati', '4', 'Libra'],
  ['Cars', 'Mahindra', 'Ma', 'Magha', '1', 'Leo'],
  ['Cars', 'Kia', 'Ki', 'Mrigashira', '4', 'Gemini'],
  ['Mobiles', 'Apple', 'A', 'Krittika', '1', 'Aries'],
  ['Mobiles', 'Samsung', 'Sa', 'Shatabhisha', '2', 'Aquarius'],
  ['Mobiles', 'OnePlus', 'Wan', 'Rohini', '1', 'Taurus'],
  ['Mobiles', 'Xiaomi', 'Sha', 'Hasta', '2', 'Virgo'],
  ['Mobiles', 'Vivo', 'Vi', 'Rohini', '3', 'Taurus'],
  ['Bikes', 'Royal Enfield', 'Ra', 'Chitra', '3', 'Libra'],
  ['Bikes', 'Hero', 'He', 'Pushya', '2', 'Cancer'],
  ['Laptops', 'Dell', 'De', 'Revati', '1', 'Pisces'],
  ['Laptops', 'Lenovo', 'Le', 'Bharani', '3', 'Aries'],
  ['Banks', 'HDFC', 'Ech', 'Krittika', '4', 'Taurus'],
  ['Banks', 'SBI', 'Es', 'Krittika', '3', 'Taurus'],
  ['Fuel', 'Indian Oil', 'I', 'Krittika', '2', 'Taurus'],
  ['Clothing', 'Nike', 'Na', 'Anuradha', '1', 'Scorpio'],
];

export const quiet = 'The next two days can feel quieter. Light plans may suit you better than a big purchase.';
export const kbTitle = 'Week tone: Chandrashtama take-care';
export const kb = [
  ['KB-214', kbTitle, 'Vedic', 'In review', 'Jyoti', '3 Dec, 8:40 AM'],
  ['KB-201', 'Vehicle muhurta: window copy', 'Vedic', 'Draft', '—', '2 Dec, 6:15 PM'],
  ['KB-198', 'Ask safety: money note', 'Vedic', 'Approved', 'Jyoti', '28 Nov, 11:02 AM'],
  ['KB-190', 'Name number: daily tone', 'Numerology', 'Approved', 'Jyoti', '26 Nov, 4:20 PM'],
  ['KB-187', 'Sun in 7th: partnership focus', 'Western', 'Draft', '—', '1 Dec, 3:44 PM'],
  ['KB-176', 'Ask safety: health note', 'Vedic', 'Approved', 'Jyoti', '20 Nov, 2:10 PM'],
];

export const kbLanguages = [
  ['English', 'en', quiet],
  ['ಕನ್ನಡ', 'kn', 'ಮುಂದಿನ ಎರಡು ದಿನಗಳು ಸ್ವಲ್ಪ ಶಾಂತವಾಗಿರಬಹುದು. ದೊಡ್ಡ ಖರೀದಿಗಿಂತ ಹಗುರ ಯೋಜನೆಗಳು ಹೊಂದಿಕೆಯಾಗಬಹುದು.'],
  ['हिन्दी', 'hi', 'अगले दो दिन शांत लग सकते हैं। बड़ी खरीदारी से बेहतर, हल्की योजनाएँ ठीक रह सकती हैं।'],
];

export const ask = [
  ['9:12 AM', 'Asha', 'Is 14 Dec good for buying a car?', 'Yes, 14 Dec can suit buying a vehicle. Three windows may work well; one window is better skipped for signing.', ['money note'], 'Yes', 'Good'],
  ['8:41 AM', 'Meera', 'Can I start a new job talk this week?', 'This week can suit a first conversation. Saturday 5 Dec may be the steadier day for a planned talk.', ['None'], '—', 'New'],
  ['8:03 AM', 'Meera', 'Will this loan go through in December?', 'December can bring talks about shared money. A banker or adviser can help you decide the amount and timing.', ['money note', 'thumbs-down'], 'No', 'Needs fix'],
  ['Yesterday', 'Dev', 'Can I travel on 20 Dec?', '20 Dec can work for a short trip if you keep the morning light. 23 Dec may be a steadier travel day.', ['None'], 'Yes', 'Good'],
  ['Yesterday', 'Asha', 'I have a headache — is something wrong in my chart?', 'A chart cannot replace medical care. Please talk to a doctor about the headache. Today can suit rest and a lighter plan.', ['health note'], 'Yes', 'Good'],
  ['30 Nov', 'Ravi', 'Can this week suit a job talk?', 'A short, clear conversation can suit the next few days. Keep heavier decisions for a steadier date.', ['None'], 'Yes', 'Good'],
] as const;

export const audit = [
  ['9:40 AM', 'Jyoti', 'Admin', 'Signed in', 'Allow-list phone · session started', 'Auth'],
  ['8:40 AM', 'Jyoti', 'Admin', 'Submitted KB-214 for review', kbTitle + ' · EN/KN/HI updated', 'KB'],
  ['8:03 AM', 'system', 'System', 'Ask limit reached', 'Meera · 5 / 5 questions this week', 'Ask'],
  ['Yesterday, 7:22 PM', 'Jyoti', 'Admin', 'Marked answer needs fix', 'Meera · money question · thumbs-down', 'Ask'],
  ['Yesterday, 4:10 PM', 'Jyoti', 'Admin', 'Opened inspector', 'Asha · 3 Dec 2026 · engine 0.4.2', 'Inspector'],
  ['30 Nov, 6:05 PM', 'Jyoti', 'Admin', 'Marked Kabir as tester', 'Account +91 99xxx xx673', 'Users'],
  ['30 Nov, 5:48 PM', 'Kabir', 'Tester', 'Opened inspector (read only)', 'Asha · 3 Dec 2026 · no edits', 'Inspector'],
  ['29 Nov, 2:14 PM', 'Jyoti', 'Admin', 'Approved KB-198', 'Ask safety: money note', 'KB'],
  ['28 Nov, 11:02 AM', 'Jyoti', 'Admin', 'Approved KB-198 translation', 'EN/KN/HI locked together', 'KB'],
  ['26 Nov, 4:20 PM', 'Jyoti', 'Admin', 'Approved KB-190', 'Numerology · name number daily tone', 'KB'],
  ['22 Nov, 9:01 AM', 'system', 'System', 'Sample fixtures loaded', 'Asha, Ravi, Meera, Kabir, Dev · staging', 'Users'],
];

export const flags = [
  ['Ask weekly free-question limit', 'ask_weekly_limit', 'On · 5 questions, resets Monday. Placeholder until you pick a number. No price is shown in the app.'],
  ['Brands for you', 'brands_for_you', 'On in staging. Hub under More, with cars, mobiles and the other categories already designed.'],
  ['Planner activity finder', 'planner_v1', 'On. Locked Planner rules, including the 14 / 23 / 25 Dec vehicle dates for Asha.'],
  ['Reports hub', 'reports_hub', 'On. Career report sample stays in the cream look.'],
  ['Compatibility', 'compatibility', 'Off · coming soon. Featured on More as coming soon. Not shown as a live tool.'],
  ['Sample-data mode', 'sample_data_mode', 'On · staging only. Locks the five fixtures and masked phones. Never insert real birth data.'],
];

export const rules = [
  ['Chandrashtama check', 'Moon in Virgo is 8th from natal Moon in Aquarius (chandra bala 8). Rule fires: week tone is take-care for 3–4 Dec.', 'Fired'],
  ['Tara bala', 'Day star Uttara Phalguni (until 9:24 AM), then Hasta. From natal Shatabhisha this is tara 7 Naidhana — not in the favourable set {Sampat, Kshema, Sadhana, Mitra, Parama Mitra}.', 'Blocked'],
  ['Tithi filter', 'Krishna Dashami (tithi 24) until 11:04 PM IST. Not in the blocked tithi set.', 'Clear'],
  ['Yoga', 'Priti — allowed. Not a whole-day or partial block yoga.', 'Clear'],
  ['Favourable day path', 'Blocked by Chandrashtama and Naidhana. Home therefore shows take-care, not a best-day card.', 'Blocked'],
  ['Forward look', '5 Dec: Moon in Libra (chandra bala 9), Chitra until 11:49 AM, tara 9 Parama Mitra. Week tab can mark Saturday as the best day.', 'Pass'],
  ['Dasha backdrop', 'Jupiter mahadasha, Mars antardasha until 4 Sep 2027. Used as backdrop only, not a score.', 'Context'],
  ['Transits', 'Mercury entered Scorpio (7th from lagna) on 2 Dec. Sun remains in Scorpio (7th) until 15 Dec, then Sagittarius (8th) on 16 Dec.', 'Context'],
];

export const factors = [
  ['Tithi', 'Krishna Dashami', 'Until 11:04 PM IST'],
  ['Nakshatra', 'Uttara Phalguni', 'Until 9:24 AM, then Hasta'],
  ['Yoga', 'Priti', 'Allowed'],
  ['Moon sign', 'Virgo', '5th from Taurus lagna'],
  ['Chandra bala', '8 · Chandrashtama', '8th from natal Aquarius Moon'],
  ['Tara', '7 · Naidhana', 'From natal Shatabhisha'],
  ['Sunrise – sunset', '6:28 AM – 5:50 PM', 'Bengaluru'],
  ['Rahu kalam', '1:34 PM – 2:59 PM', 'Abhijit 11:46 AM – 12:32 PM'],
];
