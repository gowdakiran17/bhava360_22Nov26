import type { PoolClient } from 'pg';
import type { VedicInput } from '@bhava360/engine-vedic';
import { carBrand } from '../consumer/brands-data';
import { activateCar, carActivationContext, carRuleChain } from '../consumer/car-activation';
import { evaluateCarD16 } from '../consumer/car-d16';
import { getSwissEphemeris, getVedicEngine } from '../consumer/runtime';
import { demand } from './security';

export async function inspectCar(db: PoolClient, profileId: string, slug: string) {
  const row = carBrand(slug);
  demand(row, 404);
  const { rows: [profile] } = await db.query<Omit<VedicInput, 'birthInstantUtc'> & { birth_instant: Date }>(
    `SELECT p.birth_instant,p.time_precision AS "timePrecision",
       p.iana_zone AS "timeZone",l.latitude,l.longitude
     FROM profiles p JOIN places l ON l.id=p.place_id WHERE p.id=$1 AND p.deleted_at IS NULL`,
    [profileId],
  );
  demand(profile, 404);
  const birthplace = { latitude: Number(profile.latitude), longitude: Number(profile.longitude) };
  const facts = profile.timePrecision === 'unknown' ? null : (await getVedicEngine()).computeFacts({
    ...profile, ...birthplace,
    birthInstantUtc: profile.birth_instant.toISOString(),
  });
  const { trace: comfortTrace } = evaluateCarD16(facts, birthplace, profile.timePrecision === 'known' ? await getSwissEphemeris() : null);
  const { reading } = activateCar(row, carActivationContext(facts), 'en');
  return { reading, trace: carRuleChain(row, facts), comfortTrace };
}
