import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { createReadStream, readFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { buildFixture, indexWriter, legacyCities, normalize } from '../../apps/api/src/consumer/gazetteer-index.mjs';

const renderWeb = process.argv[2] === '--render-web';
if (renderWeb && process.env.RENDER !== 'true') process.exit(0);

const cache = resolve(process.env.GEONAMES_CACHE || fileURLToPath(new URL('./cache/', import.meta.url)));
const output = resolve(renderWeb ? '.next/geonames.sqlite' :
  process.argv[2] || fileURLToPath(new URL('../../apps/api/.next/geonames.sqlite', import.meta.url)));
const fixture = fileURLToPath(new URL('../../apps/api/src/consumer/gazetteer-fixture.json', import.meta.url));
const sources = ['IN.zip', 'cities500.zip', 'admin1CodesASCII.txt', 'admin2Codes.txt',
  'countryInfo.txt', 'timeZones.txt', 'alternatenames/IN.zip'];

async function* rows(file, member) {
  const unzip = member && spawn('unzip', ['-p', file, member], { stdio: ['ignore', 'pipe', 'inherit'] });
  const done = unzip && new Promise(resolve => {
    unzip.once('error', () => resolve(null));
    unzip.once('close', resolve);
  });
  const stream = unzip ? unzip.stdout : createReadStream(file);
  for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
    if (line && !line.startsWith('#')) yield line.split('\t');
  }
  if (done && await done !== 0) throw new Error('Cannot extract ' + member + ' from ' + file);
}

async function lookup(file, key, value) {
  const result = new Map();
  for await (const row of rows(join(cache, file))) result.set(row[key], row[value]);
  return result;
}

const spellings = [
  [/b(?:angalore|engaluru) rural/, ['Hoskote', 'Hosakote']],
  [/\bkolar\b/, ['Mulbagal', 'Mulbagalu']],
  [/\bkolar\b/, ['Bangarapet', 'Bangarpet']],
  [/\bkolar\b/, ['Srinivaspur', 'Srinivaspura']],
  [/chik+a?ballapur/, ['Sidlaghatta', 'Shidlaghatta']],
  [/devana?halli/, ['Avati', 'Avathi']],
];

async function populate(db) {
  for (const source of sources) {
    const target = join(cache, source);
    if (await stat(target).catch(() => null)) continue;
    await mkdir(dirname(target), { recursive: true });
    const partial = target + '.' + process.pid + '.partial';
    try {
      execFileSync('curl', ['--fail', '--silent', '--show-error', '--location',
        '--retry', '2', '--retry-max-time', '120', '--connect-timeout', '15',
        '--max-time', '120', '--output', partial, 'https://download.geonames.org/export/dump/' + source],
      { stdio: 'inherit' });
      await rename(partial, target);
    } finally {
      await rm(partial, { force: true });
    }
  }
  const state = await lookup('admin1CodesASCII.txt', 0, 1);
  const district = await lookup('admin2Codes.txt', 0, 1);
  const country = await lookup('countryInfo.txt', 0, 4);
  const zones = await lookup('timeZones.txt', 1, 1);
  const legacy = new Map(JSON.parse(readFileSync(fixture, 'utf8'))
    .filter(([id]) => legacyCities[id]).map(row => [String(row[0]), row]));
  const taluk = new Map();
  const native = new Map();
  for await (const [id, city,,,,,, code, cc,, a1, a2, a3] of rows(join(cache, 'IN.zip'), 'IN.txt')) {
    if (code === 'ADM3') taluk.set([cc, a1, a2, a3].join('.'), city);
  }
  const alternateArchive = join(cache, 'alternatenames/IN.zip');
  const alternateMember = execFileSync('unzip', ['-Z1', alternateArchive], { encoding: 'utf8' })
    .split(/\r?\n/).find(name => /(?:^|\/)(?:IN|alternateNames(?:V2)?)\.txt$/i.test(name));
  if (!alternateMember) throw new Error('No alternate-names text file in ' + alternateArchive);
  for await (const [, id, lang, label, preferred,,, historic] of rows(alternateArchive, alternateMember)) {
    if ((lang !== 'kn' && lang !== 'hi') || !label || historic === '1') continue;
    const labels = native.get(id) || {};
    if (!labels[lang] || preferred === '1') labels[lang] = label;
    native.set(id, labels);
  }
  const writer = indexWriter(db);
  let count = 0;
  for (const [archive, member] of [['IN.zip', 'IN.txt'], ['cities500.zip', 'cities500.txt']]) {
    for await (const row of rows(join(cache, archive), member)) {
      const [id, city, ascii, alternate, lat, lon, feature, code, cc,, a1, a2, a3,, pop,,, zone] = row;
      if (feature !== 'P' || ['PPLQ', 'PPLW', 'PPLCH', 'PPLH'].includes(code) ||
          (archive === 'cities500.zip' && cc === 'IN')) continue;
      if (!zones.has(zone)) {
        // Accept valid historical IANA aliases when the reference list uses the canonical name.
        try { new Intl.DateTimeFormat('en', { timeZone: zone }); }
        catch { throw new Error('Invalid time zone for GeoNames ID ' + id); }
        if (!zone) throw new Error('Missing time zone for GeoNames ID ' + id);
      }
      const admin = [cc, a1, a2, a3];
      const subdistrict = taluk.get(admin.join('.'));
      const districtName = district.get(admin.slice(0, 3).join('.'));
      const stateName = state.get(admin.slice(0, 2).join('.'));
      const region = [...new Set([subdistrict, districtName, stateName,
        country.get(cc) || cc].filter(Boolean))].join(', ');
      const aliases = (alternate || '').split(',').filter(Boolean);
      const seed = legacy.get(id);
      if (seed) aliases.push(seed[1], seed[2]);
      let display = seed?.[1] || city;
      if (cc === 'IN' && normalize(stateName || '') === 'karnataka') {
        const areaKey = normalize(region);
        const names = [normalize(city), normalize(ascii)];
        const spelling = spellings.find(([area, choices]) =>
          area.test(areaKey) && choices.some(choice => names.includes(normalize(choice))));
        if (spelling) {
          display = spelling[1][0];
          aliases.push(...spelling[1], city);
        }
      }
      writer.add({ id: Number(id), city: display, ascii, region, latitude: Number(lat),
        longitude: Number(lon), zone, population: Number(pop) || 0, code,
        kn: native.get(id)?.kn || seed?.[9], hi: native.get(id)?.hi || seed?.[10], aliases });
      count++;
    }
  }
  writer.finish();
  return count;
}

await mkdir(dirname(output), { recursive: true });
const partial = output + '.' + process.pid + '.partial';
async function build(write) {
  const db = new DatabaseSync(partial);
  try {
    return await write(db);
  } finally {
    db.close();
  }
}

try {
  let mode = 'full';
  let count;
  if (process.env.GEONAMES_SKIP_DOWNLOAD === '1') {
    mode = 'fixture (GEONAMES_SKIP_DOWNLOAD=1)';
  } else {
    try {
      count = await build(populate);
    } catch (error) {
      console.warn('Warning: full GeoNames index unavailable. Using the offline fixture index. ' + error.message);
      await rm(partial, { force: true });
      mode = 'fixture (fallback)';
    }
  }
  if (count === undefined) {
    const sample = JSON.parse(readFileSync(fixture, 'utf8'));
    await build(db => buildFixture(db, sample));
    count = sample.length;
  }
  await rename(partial, output);
  console.log('GeoNames index (' + mode + '): ' + count + ' places, ' + (await stat(output)).size + ' bytes.');
} finally {
  await rm(partial, { force: true });
}
