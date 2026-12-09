import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Constants as C, load } from '@fusionstrings/swisseph-wasi';
import { utcAtJulianDay, type Eclipse, type EphemerisPort, type TropicalHousePort, type Orbit, type Frame } from '@bhava360/core';

const orbitId: Record<Orbit, number> = {
  sun: C.SE_SUN,
  moon: C.SE_MOON,
  mercury: C.SE_MERCURY,
  venus: C.SE_VENUS,
  mars: C.SE_MARS,
  jupiter: C.SE_JUPITER,
  saturn: C.SE_SATURN,
  uranus: C.SE_URANUS,
  neptune: C.SE_NEPTUNE,
  pluto: C.SE_PLUTO,
  meanNode: C.SE_MEAN_NODE,
  trueNode: C.SE_TRUE_NODE,
};
const frameFlag = (frame: Frame) =>
  frame === 'tropical' ? 0 : C.SEFLG_SIDEREAL;

export async function createSwissEphemeris(): Promise<EphemerisPort & TropicalHousePort> {
  const wasm = createRequire(import.meta.url).resolve(
    '@fusionstrings/swisseph-wasi/wasm',
  );
  const swiss = await load(await readFile(wasm));
  swiss.swe_set_sid_mode(C.SE_SIDM_LAHIRI, 0, 0);
  // Swiss keeps sidereal mode on the WASM instance. Restore its default even on failure.
  function inFrame<T>(frame: Frame, calculate: () => T): T {
    if (frame !== 'krishnamurti') return calculate();
    swiss.swe_set_sid_mode(C.SE_SIDM_KRISHNAMURTI, 0, 0);
    try {
      return calculate();
    } finally {
      swiss.swe_set_sid_mode(C.SE_SIDM_LAHIRI, 0, 0);
    }
  }
  function angles(
    jd: number,
    latitude: number,
    longitude: number,
    frame: Frame,
  ) {
    const result = inFrame(frame, () =>
      swiss.swe_houses_ex(
        jd,
        frameFlag(frame),
        latitude,
        longitude,
        'W'.charCodeAt(0),
      ),
    );
    if (
      result.returnCode < 0 ||
      !Number.isFinite(result.ascmc[0]) ||
      !Number.isFinite(result.ascmc[1])
    )
      throw new RangeError('Chart angles unavailable');
    return result.ascmc;
  }
  function selectedAyanamsa(jd: number) {
    const { returnCode, ayanamsa, error } = swiss.swe_get_ayanamsa_ex_ut(
      jd,
      C.SEFLG_MOSEPH,
    );
    if (returnCode < 0 || !Number.isFinite(ayanamsa))
      throw new RangeError(error || 'Invalid ayanamsa');
    return ayanamsa;
  }
  return {
    nextEclipses(jd, latitude, longitude) {
      const backend = C.SEFLG_MOSEPH;
      const location = [longitude, latitude, 0];
      const events: Eclipse[] = [];
      const visibleEvents: Eclipse[] = [];
      for (const kind of ['solar', 'lunar'] as const) {
        const solar = kind === 'solar';
        const local = (after: number) => solar
          ? swiss.swe_sol_eclipse_when_loc(after, backend, location, 0)
          : swiss.swe_lun_eclipse_when_loc(after, backend, location, 0);
        function contacts(tret: ArrayLike<number>, visible: boolean): Eclipse {
          const first = solar ? (visible ? 1 : 2) : 6;
          const last = solar ? (visible ? 4 : 3) : 7;
          const max = tret[0];
          if (!(tret[first] > 0 && tret[last] >= tret[first] && max > 0))
            throw new RangeError('Eclipse contacts unavailable');
          return {
            kind, visible,
            ...(!solar && tret[2] === 0 ? { penumbral: true } : {}),
            firstContactUtc: utcAtJulianDay(tret[first]),
            maximumUtc: utcAtJulianDay(max),
            lastContactUtc: utcAtJulianDay(tret[last]),
          };
        }
        function localContacts(tret: ArrayLike<number>) {
          if (solar) return contacts(tret, true);
          // Local lunar results zero out contacts that occur below the horizon.
          // Keep the actual contacts and use the local search to determine visibility.
          const global = swiss.swe_lun_eclipse_when(tret[0] - 1, backend, 0, false);
          if (global.returnCode < 0) throw new Error(global.error);
          return contacts(global.tret, true);
        }
        let observer = local(jd - 1);
        if (observer.returnCode < 0) throw new Error(observer.serr);
        while (observer.tret[0] > 0 && observer.tret[0] < jd) {
          observer = local(observer.tret[0] + 1);
          if (observer.returnCode < 0) throw new Error(observer.serr);
        }
        if (observer.tret[0] > 0) visibleEvents.push(localContacts(observer.tret));
        let cursor = jd;
        for (let i = 0; i < 2; i++) {
          const global = solar ? swiss.swe_sol_eclipse_when_glob(cursor, backend, 0, false)
            : swiss.swe_lun_eclipse_when(cursor, backend, 0, false);
          if (global.returnCode < 0) throw new Error(global.error);
          const maximum = global.tret[0];
          const visible = observer.tret[0] > 0 && Math.abs(observer.tret[0] - maximum) < 1;
          events.push(visible ? localContacts(observer.tret) : contacts(global.tret, false));
          if (visible && i === 0) {
            observer = local(maximum + 1);
            if (observer.returnCode < 0) throw new Error(observer.serr);
          }
          cursor = maximum + 1;
        }
      }
      const byTime = (a: Eclipse, b: Eclipse) => a.maximumUtc.localeCompare(b.maximumUtc);
      return { events: events.sort(byTime), nextVisible: visibleEvents.sort(byTime)[0] ?? null };
    },
    chiron: () => null, // The offline distribution contains no asteroid ephemeris.
    tropicalHouses(jd, latitude, longitude, system) {
      const h = swiss.swe_houses_ex2(jd, 0, latitude, longitude, system.charCodeAt(0));
      if (h.returnCode < 0) return null;
      return {cusps:h.cusps.slice(1,13),ascendant:h.ascmc[0],mc:h.ascmc[1],
        cuspSpeeds:h.cusp_speed.slice(1,13),ascendantSpeed:h.ascmc_speed[0],mcSpeed:h.ascmc_speed[1]};
    },
    kpPlacidus(jd, latitude, longitude, target) {
      return inFrame('krishnamurti', () => {
        const offset = selectedAyanamsa(jd); // Uses the currently selected Swiss mode.
        const system = 'P'.charCodeAt(0);
        if (target === undefined) {
          const h = swiss.swe_houses_ex2(
            jd,
            C.SEFLG_SIDEREAL,
            latitude,
            longitude,
            system,
          );
          return h.returnCode < 0
            ? null
            : { cusps: h.cusps.slice(1, 13), armc: h.ascmc[2], offset };
        }
        const rad = Math.PI / 180;
        const nut = swiss.swe_calc_ut(jd, C.SE_ECL_NUT, C.SEFLG_MOSEPH);
        if (nut.returnCode < 0) return null;
        const eps = nut.xx[0],
          lambda = (target + offset) * rad;
        const ra = Math.atan2(
          Math.sin(lambda) * Math.cos(eps * rad),
          Math.cos(lambda),
        );
        const dec = Math.asin(Math.sin(lambda) * Math.sin(eps * rad));
        // Eastern horizon: negative hour angle at zero geometric altitude.
        const ha = Math.acos(-Math.tan(latitude * rad) * Math.tan(dec));
        if (!Number.isFinite(ha)) return null;
        const armc = ((ra - ha) / rad + 360) % 360;
        const h = swiss.swe_houses_armc(armc, latitude, eps, system);
        if (h.returnCode < 0) return null;
        const cusps = Array.from(
          h.cusps.slice(1, 13),
          (x) => (x - offset + 360) % 360,
        );
        if (Math.abs(((cusps[0] - target + 540) % 360) - 180) > 1e-7)
          return null;
        cusps[0] = target; // Preserve the exact half-open row after the round-trip check.
        return { cusps, armc, offset };
      });
    },
    strengthPosition(jd, body) {
      const id = orbitId[body],
        backend = C.SEFLG_MOSEPH;
      const position = swiss.swe_calc_ut(jd, id, backend | C.SEFLG_SIDEREAL);
      const equatorial = swiss.swe_calc_ut(
        jd,
        id,
        backend | C.SEFLG_EQUATORIAL,
      );
      const disc = swiss.swe_pheno_ut(jd, id, backend);
      for (const result of [position, equatorial]) {
        if (
          result.returnCode < 0 ||
          !(result.returnCode & backend) ||
          !Number.isFinite(result.xx[1])
        )
          throw new RangeError(result.error || 'Strength position unavailable');
      }
      const elements = swiss.swe_get_orbital_elements(
        jd + swiss.swe_deltat(jd),
        body === 'sun' ? C.SE_EARTH : id,
        backend,
      );
      if (elements.returnCode < 0 || !Number.isFinite(elements.elements[9]))
        throw new RangeError(elements.error || 'Mean longitude unavailable');
      const meanLongitude =
        (elements.elements[9] -
          selectedAyanamsa(jd) +
          (body === 'sun' ? 180 : 0) +
          360) %
        360;
      return {
        latitude: position.xx[1],
        declination: equatorial.xx[1],
        meanLongitude,
        discArcminutes:
          disc.returnCode >= 0 && disc.attr[3] > 0 ? disc.attr[3] * 60 : null,
      };
    },
    solarGeometry(jd, latitude, longitude, elevationM, frame = 'lahiri') {
      const [, mc] = angles(jd, latitude, longitude, frame);
      const sun = swiss.swe_calc_ut(jd, C.SE_SUN, C.SEFLG_MOSEPH);
      const equation = swiss.swe_time_equ(jd);
      if (sun.returnCode < 0 || equation.returnCode < 0)
        throw new RangeError('Solar geometry unavailable');
      const altitude = swiss.swe_azalt(
        jd,
        0,
        [longitude, latitude, elevationM],
        1013.25,
        15,
        [sun.xx[0], sun.xx[1], sun.xx[2]],
      )[1];
      return {
        mc,
        altitude,
        apparentHour: ((jd + 0.5 + longitude / 360 + equation.te) % 1) * 24,
      };
    },
    riseSet(
      jd,
      body,
      event,
      latitude,
      longitude,
      elevationM = 0,
      method = 'apparent-upper-limb',
    ) {
      const traditional =
        body === 'sun' &&
        event === 'rise' &&
        method === 'traditional-disc-centre';
      const rsmi =
        event === 'set'
          ? C.SE_CALC_SET
          : C.SE_CALC_RISE |
            (traditional ? C.SE_BIT_DISC_CENTER | C.SE_BIT_NO_REFRACTION : 0);
      const result = swiss.swe_rise_trans(
        jd,
        orbitId[body],
        null,
        C.SEFLG_MOSEPH,
        rsmi,
        [longitude, latitude, elevationM],
        1013.25,
        15,
      );
      if (result.returnCode === -2) return null;
      if (result.returnCode < 0 || !Number.isFinite(result.tret))
        throw new RangeError(result.error || 'Rise/set computation failed');
      return result.tret;
    },
    longitude(jd, orbit, frame) {
      const requested = C.SEFLG_MOSEPH | C.SEFLG_SPEED | frameFlag(frame);
      const { returnCode, xx, error } = inFrame(frame, () =>
        swiss.swe_calc_ut(jd, orbitId[orbit], requested),
      );
      if (
        returnCode < 0 ||
        (returnCode & requested) !== requested ||
        !Number.isFinite(xx[0]) ||
        !Number.isFinite(xx[3])
      ) {
        throw new RangeError(
          error ||
            'Ephemeris could not supply the requested position and speed',
        );
      }
      return { longitude: xx[0], speed: xx[3], flag: 'SEFLG_MOSEPH' };
    },
    lahiriAyanamsa: selectedAyanamsa,
    ascendant(jd, latitude, longitude, frame) {
      return angles(jd, latitude, longitude, frame)[0];
    },
  };
}
