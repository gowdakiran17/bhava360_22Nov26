import { readdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

async function list(directory, pattern, prefix) {
  const entries = await readdir(new URL(directory, root), {
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) => prefix + entry.name)
    .sort();
}

// The placeholder lets Next trace the file before the hashed assets exist.
const [fonts, styles, icons] = process.argv.includes('--prepare')
  ? [[], [], []]
  : await Promise.all([
      list('.next/static/media', /\.woff2$/, '/_next/static/media/'),
      list('.next/static/css', /\.css$/, '/_next/static/css/'),
      list(
        'public/icons',
        /^app_icon_(?:180|192|512|maskable_512)\.png$/,
        '/icons/',
      ),
    ]);

await writeFile(
  new URL('offline-assets.generated.json', root),
  JSON.stringify({ icons: [...icons, '/favicon.ico'], fonts, styles }) + '\n',
);
