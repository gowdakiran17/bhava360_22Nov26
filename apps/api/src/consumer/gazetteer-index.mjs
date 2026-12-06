export function normalize(value) {
  // Strip accents from Latin letters while preserving Indic vowel signs.
  return value.toLowerCase().normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

export const reverse = value => [...value].reverse().join('');

export const legacyCities = {
  1277333: 'Bengaluru', 1262321: 'Mysuru', 1273294: 'Delhi',
  1275339: 'Mumbai', 1264527: 'Chennai', 1263780: 'Mangaluru',
  1270752: 'Kalaburagi',
};

export function indexWriter(db) {
  db.exec(`
    PRAGMA cache_size=-32768;
    PRAGMA journal_mode=OFF;
    CREATE TABLE locations (
      geoname_id INTEGER PRIMARY KEY, city TEXT, label TEXT, name_kn TEXT,
      name_hi TEXT, aliases TEXT, latitude REAL, longitude REAL, iana_zone TEXT,
      india INTEGER, population INTEGER, seat INTEGER
    );
    CREATE TABLE names (name TEXT, reversed TEXT, geoname_id INTEGER, qualified INTEGER);
    BEGIN;
  `);
  const location = db.prepare('INSERT INTO locations VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
  const name = db.prepare('INSERT INTO names VALUES(?,?,?,?)');
  return {
    add({ id, city, ascii, region, latitude, longitude, zone, population, code, kn, hi, aliases = [] }) {
      const area = region.split(', ').filter(part => part && normalize(part) !== normalize(city));
      const label = [city, ...area].join(', ');
      const alternate = [...new Set([city, ascii, kn, hi, ...aliases].filter(Boolean))];
      location.run(id, city, label, kn || city, hi || city, JSON.stringify(alternate),
        latitude, longitude, zone, Number(region === 'India' || region.endsWith(', India')),
        population, ['PPLC', 'PPLA', 'PPLA2'].includes(code) ? 2 : Number(/^PPLA[345]$/.test(code)));
      const keys = new Set(alternate.map(normalize).filter(Boolean));
      for (const key of keys) name.run(key, reverse(key), id, 0);
      const qualified = normalize(label);
      if (!keys.has(qualified)) name.run(qualified, null, id, 1);
    },
    finish() {
      db.exec(`
        CREATE INDEX names_prefix ON names (name);
        CREATE INDEX names_suffix ON names (reversed) WHERE qualified=0;
        COMMIT;
      `);
    },
  };
}

export function buildFixture(db, rows) {
  const writer = indexWriter(db);
  for (const [id, city, ascii, region, latitude, longitude, zone, population, code, kn, hi] of rows) {
    writer.add({ id, city, ascii, region, latitude, longitude, zone, population, code, kn, hi });
  }
  writer.finish();
}
