export function optionalDate(value?: string | null): Date | undefined {
  if (!value) return;
  const date = new Date(value);
  if (Number.isFinite(date.getTime())) return date;
}
