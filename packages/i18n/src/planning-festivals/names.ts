export const festivalNameKeys = {
  ugadi: 'Ugadi', deepavali: 'Deepavali', sankranti: 'Sankranti', ekadashi: 'Ekadashi',
  pradosh: 'Pradosh', purnima: 'Purnima', amavasya: 'Amavasya',
  utpanna: 'Utpanna', vinayaka: 'Vinayaka', vivah: 'Vivah', subramanya: 'Subramanya',
  dhanu: 'Dhanu', mokshada: 'Mokshada', hanuman: 'Hanuman', datta: 'Datta',
  christmas: 'Christmas', sankashti: 'Sankashti',
  'purnima-fast': 'PurnimaFast', 'masik-shivaratri': 'MasikShivaratri',
} as const;

export function mergeFestivalEntries<T extends { id: keyof typeof festivalNameKeys; date: string }>(entries: readonly T[]) {
  return entries.filter(entry => !entries.some(other => other.date === entry.date && (
    (entry.id === 'sankranti' && other.id === 'dhanu') ||
    (entry.id === 'ekadashi' && (other.id === 'mokshada' || other.id === 'utpanna'))
  )));
}
