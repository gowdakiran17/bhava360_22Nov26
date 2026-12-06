import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import fixture from './gazetteer-fixture.json';

const zip = spawnSync('zip', ['-v']);
const unzip = spawnSync('unzip', ['-v']);
const hasZip = !zip.error && zip.status === 0;
const hasUnzip = !unzip.error && unzip.status === 0;

it('builds a portable SQLite index from the text fixture without a GeoNames download', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bhava-geonames-'));
  try {
    const file = join(dir, 'geonames.sqlite');
    execFileSync(process.execPath, ['scripts/geonames/build.mjs', file], {
      env: { ...process.env, GEONAMES_SKIP_DOWNLOAD: '1' },
    });
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      expect(db.prepare('SELECT count(*) AS count FROM locations').get()?.count).toBe(fixture.length);
      expect(db.prepare('SELECT label, iana_zone FROM locations WHERE city=?').get('Nandagudi')).toEqual({
        label: 'Nandagudi, Hosakote, Bangalore Rural, Karnataka, India',
        iana_zone: 'Asia/Kolkata',
      });
      expect(db.prepare('SELECT geoname_id FROM names WHERE name=?').get('bangarpet')?.geoname_id).toBe(900000004);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it.skipIf(!hasZip || !hasUnzip)('joins GeoNames dump records from a cached sample and excludes duplicate and historical places (requires zip and unzip)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bhava-geonames-cache-'));
  try {
    const row = (id: number, name: string, code: string, country: string, zone: string, feature = 'P') =>
      [id, name, name, '', '13.15', '77.92', feature, code, country, '', '19', '583', '0004',
        '', '2000', '', '', zone, '2026-01-01'].join('\t');
    const text = (path: string, value: string) => writeFileSync(join(dir, path), value + '\n');
    const archive = (path: string, member: string, value: string) => {
      text(member, value);
      execFileSync('zip', ['-q', path, member], { cwd: dir });
    };
    mkdirSync(join(dir, 'alternatenames'));
    archive('IN.zip', 'IN.txt', [
      row(1, 'Hosakote', 'ADM3', 'IN', 'Asia/Kolkata', 'A'),
      row(2, 'Nandagudi', 'PPL', 'IN', 'Asia/Kolkata'),
      row(3, 'Historical', 'PPLH', 'IN', 'Asia/Kolkata'),
    ].join('\n'));
    archive('cities500.zip', 'cities500.txt', [
      row(2, 'Nandagudi', 'PPL', 'IN', 'Asia/Kolkata'),
      row(4, 'Kathmandu', 'PPLC', 'NP', 'Asia/Kathmandu'),
    ].join('\n'));
    archive('alternatenames/IN.zip', 'alternateNamesV2.txt', '1\t2\tkn\tನಂದಗುಡಿ\t1');
    text('admin1CodesASCII.txt', 'IN.19\tKarnataka');
    text('admin2Codes.txt', 'IN.19.583\tBangalore Rural');
    text('countryInfo.txt', 'IN\tIND\t356\tIN\tIndia\nNP\tNPL\t524\tNP\tNepal');
    text('timeZones.txt', 'IN\tAsia/Kolkata\nNP\tAsia/Kathmandu');
    const file = join(dir, 'geonames.sqlite');
    execFileSync(process.execPath, ['scripts/geonames/build.mjs', file], {
      env: { ...process.env, GEONAMES_CACHE: dir, GEONAMES_SKIP_DOWNLOAD: '' },
    });
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      expect(db.prepare('SELECT label, name_kn, iana_zone FROM locations ORDER BY geoname_id').all()).toEqual([
        { label: 'Nandagudi, Hosakote, Bangalore Rural, Karnataka, India', name_kn: 'ನಂದಗುಡಿ', iana_zone: 'Asia/Kolkata' },
        { label: 'Kathmandu, Nepal', name_kn: 'Kathmandu', iana_zone: 'Asia/Kathmandu' },
      ]);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('warns and writes a usable fixture index when the download fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bhava-geonames-fallback-'));
  try {
    const file = join(dir, 'geonames.sqlite');
    writeFileSync(join(dir, 'curl'), '#!/bin/sh\nexit 22\n', { mode: 0o755 });
    const result = spawnSync(process.execPath, ['scripts/geonames/build.mjs', file], {
      env: { ...process.env, GEONAMES_CACHE: dir, GEONAMES_SKIP_DOWNLOAD: '', PATH: dir + ':' + process.env.PATH },
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('Warning: full GeoNames index unavailable. Using the offline fixture index.');
    expect(result.stdout).toContain('GeoNames index (fixture (fallback)): ' + fixture.length + ' places');
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      expect(db.prepare('SELECT count(*) AS count FROM locations').get()?.count).toBe(fixture.length);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('restricts the GeoNames download and redirects to HTTPS', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bhava-geonames-curl-'));
  try {
    const argsFile = join(dir, 'curl-args');
    writeFileSync(join(dir, 'curl'), '#!/bin/sh\nprintf "%s\\n" "$@" > "$CURL_ARGS_FILE"\nexit 22\n', { mode: 0o755 });
    execFileSync(process.execPath, ['scripts/geonames/build.mjs', join(dir, 'geonames.sqlite')], {
      env: {
        ...process.env,
        CURL_ARGS_FILE: argsFile,
        GEONAMES_CACHE: dir,
        GEONAMES_SKIP_DOWNLOAD: '',
        PATH: dir + ':' + process.env.PATH,
      },
      stdio: 'pipe',
    });
    const args = readFileSync(argsFile, 'utf8').trimEnd().split('\n');
    for (const flag of ['--proto', '--proto-redir']) {
      const index = args.indexOf(flag);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(args[index + 1]).toBe('=https');
    }
    expect(args.at(-1)).toMatch(/^https:\/\//);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
