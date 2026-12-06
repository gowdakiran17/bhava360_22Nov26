import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Pool, PoolClient } from 'pg';
import tzLookup from 'tz-lookup';
import { invalid, uuid, type Body } from './common';
import { buildFixture, legacyCities, normalize, reverse } from './gazetteer-index.mjs';
import fixture from './gazetteer-fixture.json';

type Location = {
  geoname_id: number;
  city: string;
  label: string;
  name_kn: string;
  name_hi: string;
  aliases: string;
  latitude: number;
  longitude: number;
  iana_zone: string;
};
type Seed = Pick<Location, 'city' | 'name_kn' | 'name_hi' | 'latitude' | 'longitude' | 'iana_zone'> & { id: string };

function withinOne(left: string, right: string) {
  let a = [...left], b = [...right];
  if (a.length > b.length) [a, b] = [b, a];
  const longer = b.length > a.length;
  if (b.length - a.length > 1) return 0;
  let edits = 0;
  for (let i = 0, j = 0; j < b.length; j++) {
    if (a[i] === b[j]) i++;
    else {
      if (++edits > 1) return 0;
      if (!longer) i++;
    }
  }
  return 1;
}

let index: DatabaseSync | undefined;
function gazetteer() {
  if (index) return index;
  const fixtureMode = process.env.NODE_ENV === 'test';
  const db = fixtureMode ? new DatabaseSync(':memory:') :
    new DatabaseSync(join(process.cwd(), '.next', 'geonames.sqlite'), { readOnly: true });
  if (fixtureMode) buildFixture(db, fixture);
  db.exec('PRAGMA cache_size=-32768; PRAGMA temp_store=FILE;');
  db.function('within_one', { deterministic: true }, (a, b) => withinOne(String(a), String(b)));
  index = db;
  return db;
}

function findLocations(db: DatabaseSync, query: string) {
  const q = normalize(query);
  const chars = [...q];
  if (chars.length < 2) return [];
  const first = chars.slice(0, Math.floor(chars.length / 2)).join('');
  const last = reverse(chars.slice(Math.floor(chars.length / 2)).join(''));
  // An edit can affect at most one half. The prefix and reversed-name indexes
  // bound candidate lookup before the edit-distance check.
  return db.prepare(`
    WITH candidates AS (
      SELECT geoname_id, CASE WHEN name=? AND qualified=0 THEN 0 ELSE 1 END AS quality
        FROM names WHERE name>=? AND name<?
      UNION ALL
      SELECT geoname_id, 2 FROM names
        WHERE ? AND qualified=0 AND name>=? AND name<? AND within_one(name, ?)
      UNION ALL
      SELECT geoname_id, 2 FROM names
        WHERE ? AND qualified=0 AND reversed>=? AND reversed<? AND within_one(name, ?)
    ), ranked AS (
      SELECT geoname_id, min(quality) AS quality FROM candidates GROUP BY geoname_id
    )
    SELECT locations.* FROM ranked JOIN locations USING(geoname_id)
    ORDER BY quality, india DESC, seat DESC, population DESC, label, geoname_id LIMIT 20
  `).all(q, q, q + '\u{10ffff}', Number(chars.length >= 4),
    first, first + '\u{10ffff}', q, Number(chars.length >= 4),
    last, last + '\u{10ffff}', q) as unknown as Location[];
}

function stableId(key: string) {
  const hash = createHash('sha256').update('bhava360:place:' + key).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export async function searchPlaces(pool: Pool, query: string) {
  const hits = findLocations(gazetteer(), query);
  const cities = hits.flatMap(hit => legacyCities[hit.geoname_id] ?? []);
  const seeds = cities.length ? (await pool.query<Seed>(
    'SELECT id,city,name_kn,name_hi,latitude,longitude,iana_zone FROM places WHERE city=ANY($1::text[])',
    [cities],
  )).rows : [];
  return hits.map(({ geoname_id, city, label, name_kn, name_hi, latitude, longitude, iana_zone }) => {
    const seed = seeds.find(row => row.city === legacyCities[geoname_id]);
    return {
      city, name_kn, name_hi, latitude, longitude, iana_zone,
      ...seed, label, geoname_id,
      id: seed?.id || stableId('geonames:' + geoname_id),
      selection: seed ? { place_id: seed.id } : { place: { geoname_id } },
    };
  });
}

function pinPlace(latitude: unknown, longitude: unknown) {
  if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return invalid();
  const lat = Number(latitude.toFixed(5));
  const lon = Number(longitude.toFixed(5));
  const label = lat.toFixed(5) + ', ' + lon.toFixed(5);
  return { id: stableId('pin:' + label), label, lat, lon, zone: tzLookup(lat, lon) };
}

async function persist(db: PoolClient, id: string, label: string, aliases: string[],
  kn: string, hi: string, lat: number, lon: number, zone: string, suffix: string) {
  const values = [id, label, aliases, kn, hi, lat, lon, zone];
  const insert = `INSERT INTO places(id,city,aliases,name_kn,name_hi,latitude,longitude,iana_zone,native_review)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,'pending')`;
  const inserted = await db.query(insert + ' ON CONFLICT DO NOTHING', values);
  const existing = await db.query('SELECT iana_zone FROM places WHERE id=$1', [id]);
  if (inserted.rowCount || existing.rows.length) return { id, zone: existing.rows[0].iana_zone };
  values[1] = label + ' [' + suffix + ']';
  const result = await db.query(insert +
    ' ON CONFLICT (id) DO UPDATE SET id=excluded.id RETURNING iana_zone', values);
  return { id, zone: result.rows[0].iana_zone };
}

export async function readPlace(db: PoolClient, previousId: unknown, body: Body):
  Promise<Seed & { source?: { key: string; aliases: string[] } }> {
  const fields = 'id,city,name_kn,name_hi,latitude,longitude,iana_zone';
  if (body.place === undefined) {
    const id = uuid(Object.hasOwn(body, 'place_id') ? body.place_id : previousId);
    const row = (await db.query<Seed>('SELECT ' + fields + ' FROM places WHERE id=$1', [id])).rows[0];
    if (!row) return invalid();
    return row;
  }
  if (body.place_id !== undefined || !body.place || typeof body.place !== 'object' || Array.isArray(body.place)) return invalid();
  const selection = body.place as Body;
  if ('geoname_id' in selection) {
    if (typeof selection.geoname_id !== 'number' || !Number.isSafeInteger(selection.geoname_id) ||
        'latitude' in selection || 'longitude' in selection) return invalid();
    const hit = gazetteer().prepare('SELECT * FROM locations WHERE geoname_id=?')
      .get(selection.geoname_id) as Location | undefined;
    if (!hit) return invalid();
    const legacy = legacyCities[hit.geoname_id];
    if (legacy) {
      const seed = (await db.query<Seed>('SELECT ' + fields + ' FROM places WHERE city=$1', [legacy])).rows[0];
      if (seed) return seed;
    }
    const key = 'geonames:' + hit.geoname_id;
    return { ...hit, id: stableId(key), city: hit.label, source: { key, aliases: [...JSON.parse(hit.aliases), key] as string[] } };
  }
  const pin = pinPlace(selection.latitude, selection.longitude);
  return {
    id: pin.id, city: pin.label, name_kn: pin.label, name_hi: pin.label, latitude: pin.lat,
    longitude: pin.lon, iana_zone: pin.zone, source: { key: 'pin:' + pin.id, aliases: [pin.label] },
  };
}

export async function resolvePlace(db: PoolClient, previousId: unknown, body: Body) {
  const place = await readPlace(db, previousId, body);
  if (!place.source) return { id: place.id, zone: place.iana_zone };
  return persist(db, place.id, place.city, place.source.aliases, place.name_kn, place.name_hi,
    place.latitude, place.longitude, place.iana_zone, place.source.key);
}
