export type SavedRange = { startUtc: string; endUtc: string };
type SavedBase = { id: string; title: string };
export type SavedItems = {
  answer: SavedBase & { question: string; date: string; windows: SavedRange[]; answer?: { text: string; ai: boolean } }
  date: SavedBase & { date: string; windows?: SavedRange[] };
  'date-search': SavedBase & { activity: string; daytime?: string; from: string; to: string; partner?: string };
  report: SavedBase;
  decision: SavedBase & { check: 'mobile' | 'vehicle'; band: 'supportive' | 'steady' | 'take-care' };
  name: SavedBase;
  event: SavedBase & { date: string };
};
export type SavedKind = keyof SavedItems;
type SavedData = { [K in SavedKind]: SavedItems[K][] };
export const savedChangeEvent = 'bhava360:saved-change';
const prefix = 'bhava360:saved:';
const key = (profileId: string) => prefix + profileId;

function read(profileId: string): Partial<SavedData> {
  if (typeof window === 'undefined') return {};
  try {
    const data = JSON.parse(window.localStorage.getItem(key(profileId)) ?? 'null');
    return data?.version === 1 && data.items && typeof data.items === 'object' ? data.items : {};
  } catch {
    return {};
  }
}

function write(profileId: string, items: Partial<SavedData> | null) {
  if (typeof window === 'undefined') return false;
  try {
    if (items) window.localStorage.setItem(key(profileId), JSON.stringify({ version: 1, items }));
    else window.localStorage.removeItem(key(profileId));
  } catch {
    return false;
  }
  window.dispatchEvent(new CustomEvent(savedChangeEvent, { detail: { profileId } }));
  return true;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(prefix))
      window.dispatchEvent(new CustomEvent(savedChangeEvent, { detail: { profileId: event.key.slice(prefix.length) } }));
  });
}

export function listSaved<K extends SavedKind>(kind: K, profileId: string): SavedItems[K][] {
  const items = read(profileId)[kind];
  return Array.isArray(items) ? items : [];
}

export function addSaved<K extends SavedKind>(kind: K, profileId: string, item: SavedItems[K]) {
  const items = read(profileId);
  return write(profileId, { ...items, [kind]: [item, ...listSaved(kind, profileId).filter(saved => saved.id !== item.id)].slice(0, 100) });
}

export function removeSaved<K extends SavedKind>(kind: K, profileId: string, id: string) {
  const items = read(profileId);
  return write(profileId, { ...items, [kind]: listSaved(kind, profileId).filter(saved => saved.id !== id) });
}

export function clearSaved(profileId: string) {
  return write(profileId, null);
}
