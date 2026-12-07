import { catalogue, type Locale } from '@bhava360/i18n';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import type { NameDecisionDTO } from '../../../../api/src/consumer/name-decision';
import type { NameDisplay } from './view';

type Result = Extract<NameDecisionDTO, { result: unknown }>['result'];
export function nameDisplay(result: Result, locale: Locale): NameDisplay {
  const c = catalogue(locale);
  const { origin, name, number, planet, needsBirthTime } = result;
  const house = origin?.house;
  const ordinal = house ? c[`chartOrdinal${house}` as keyof typeof c] : '';
  return {
    name,
    label: house ? c.toolsGentleFit : undefined,
    soundLine: origin && house ? c.toolsNameSound
      .replace('{sound}', origin.sound)
      .replace('{star}', origin.star)
      .replace('{house}', ordinal)
      .replace('{meaning}', brandsCatalogue(locale).text(`brandsAreas${house}` as BrandsKey)) : undefined,
    numberLine: planet ? (number === 5 ? c.toolsNameNumber : c.toolsNamePlainNumber)
      .replace('{number}', new Intl.NumberFormat(locale).format(number))
      .replace('{planet}', planet)
      .replace('{theme}', c.toolsMercuryTheme) : undefined,
    needsBirthTime,
  };
}
