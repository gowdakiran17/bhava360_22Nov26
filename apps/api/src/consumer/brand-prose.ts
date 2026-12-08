export const unsupportedBrandWording = /\b(?:might|will|unlucky|bad|inauspicious|scores?|percentages?|percent|formula|tara|gems?|gemstones?|crystals?|remed(?:y|ies)|danger|doom(?:ed)?|fear|risk|guaranteed|destined|lucky colou?r)\b|%|ಅಶುಭ|ರತ್ನ|ಪರಿಹಾರ|अशुभ|रत्न|उपाय/iu;
const unsupportedBrandAiTerms = /\b(?:could|count(?:s|ed|ing)?|stars?|nakshatras?)\b|ಎಣಿಕೆ|ಗಣನೆ|ನಕ್ಷತ್ರ|ಗಣಕ|गणना|गिनती|नक्षत्र|✦/iu;

export function filteredBrandAiLine(line: string | null): string | null {
  return line && !unsupportedBrandWording.test(line) && !unsupportedBrandAiTerms.test(line) ? line : null;
}
