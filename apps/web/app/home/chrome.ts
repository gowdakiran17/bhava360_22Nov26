export function fill(template: string, params: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (match, key) => params[key] ?? match);
}
