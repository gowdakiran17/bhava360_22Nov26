export function themeValues(css: string, theme: 'light' | 'dark') {
  const block = css.split('[data-theme="' + theme + '"] {')[1]?.split('}')[0];
  function value(key: string) {
    const match = block?.match(new RegExp(key + ':\\s*([^;]+);'));
    if (!match) throw new Error('Missing theme token ' + key);
    return match[1].trim();
  }
  return { page: value('--page'), accent: value('--plum') };
}
