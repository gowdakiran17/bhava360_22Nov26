type DateWindow = { startLocal: string; endLocal: string; localized_tone: string; user_text: string };

export function practicalDateWindows<T extends DateWindow>(rows: readonly T[]) {
  const merged: T[] = [];
  for (const row of [...rows].sort((a, b) => Date.parse(a.startLocal) - Date.parse(b.startLocal))) {
    const previous = merged.at(-1);
    if (previous?.endLocal === row.startLocal && previous.startLocal.slice(0, 10) === row.startLocal.slice(0, 10) &&
      previous.localized_tone === row.localized_tone && previous.user_text === row.user_text) {
      previous.endLocal = row.endLocal;
    } else {
      merged.push({ ...row });
    }
  }
  return merged.filter(row => Date.parse(row.endLocal) - Date.parse(row.startLocal) >= 15 * 60_000);
}
