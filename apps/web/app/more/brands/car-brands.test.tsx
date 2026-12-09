// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { brandsCatalogue, brandsV3Keys } from '../../../../../packages/i18n/src/brands';
import { unsupportedBrandWording } from '../../../../api/src/consumer/brand-prose';
import { buildBrands } from '../../../../api/src/consumer/brands';
import type { CarReading, CarRow } from '../../../../api/src/consumer/car-reading';
import type { VehicleComfort } from '../../../../api/src/consumer/car-d16';
import { CarDetail, CarList, CarLoadState, ComfortCard } from './car-brands';
import { liveDisplay } from './display';
import { sampleBirth } from './sample-view';

const asha = { ...sampleBirth, id: 'asha', name: 'Asha', city: 'Bengaluru' };
const href = (path: string) => path;
async function feed(brand?: string, unknown = false, locale: 'en' | 'kn' = 'en') {
  return buildBrands(unknown ? { ...asha, timePrecision: 'unknown' } : asha,
    'cars', locale, new Set(), true, 'test', null, undefined, undefined, { brand });
}
let readings: Record<string, CarReading>;
let rows: readonly CarRow[];
beforeAll(async () => {
  // Use the Node byte-array realm for the WASM file read by the ephemeris.
  vi.stubGlobal('Uint8Array', Object.getPrototypeOf(Buffer.prototype).constructor);
  const brands = ['maruti', 'hyundai', 'kia', 'dodge'];
  readings = Object.fromEntries(await Promise.all(brands.map(async brand => [brand, (await feed(brand)).feed!.detail!])));
  readings.unknown = (await feed('toyota', true)).feed!.detail!;
  rows = liveDisplay(await feed(), 'en')?.carV3?.rows ?? [];
});
afterAll(() => vi.unstubAllGlobals());
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

function detail(name: string, aiLine?: string) {
  return render(<CarDetail reading={readings[name]} locale="en" person="Asha" href={href} aiLine={aiLine} />);
}

it('renders the Maruti story in order with the correct chart and buying check', () => {
  const { container } = detail('maruti');
  const sequence = [
    'Supportive for you', 'Maruti may bring more ease to home and comfort', '“Ma”',
    'Magha’s guide, Ketu, sits in your 9th house', 'Your link to Maruti',
    'What may draw attention in your chart', 'The car-buying check', 'Vehicles can sit comfortably for you',
    'None of your planets sit in Magha', 'What Maruti may bring', 'People often notice changes',
    'Find good days to buy', 'How this works', 'Safety and budget come first',
  ];
  let cursor = 0;
  for (const text of sequence) {
    cursor = container.textContent!.indexOf(text, cursor);
    expect(cursor, text).toBeGreaterThanOrEqual(0);
    cursor += text.length;
  }
  expect(container.querySelectorAll('.car-steps li')).toHaveLength(4);
  expect(screen.getByRole('group', { name: 'Your 4th house · Leo, Lit by Maruti' }).dataset.activated).toBe('true');
  expect(screen.getByRole('group', { name: 'Your 9th house · Capricorn, Where Ketu sits' }).dataset.lord).toBe('true');
  expect([...container.querySelectorAll('.car-meaning > b')].map(node => node.textContent)).toEqual(['4', '9']);
  expect(container.querySelectorAll('.car-checks li')).toHaveLength(3);
  expect(container.querySelectorAll('.car-bring')).toHaveLength(3);
  expect(screen.queryByText('Where to take care')).toBeNull();
  expect(container.querySelector('.car-rules')).toBeNull();
  expect(container.querySelector('details')?.open).toBe(false);
});

it('shows the Hyundai care reason and Saturn placement only when the rules fire', () => {
  detail('hyundai');
  expect(screen.getByText('Take care')).toBeTruthy();
  expect(screen.getByText(/Rahu sits in your 3rd house/)).toBeTruthy();
  expect(screen.getByText('Pushya’s guide, Saturn, sits in your 12th house')).toBeTruthy();
});

it('shows Kia’s sign-only Mrigashira placement and no star occupants', () => {
  detail('kia');
  expect(screen.getByText('Mrigashira, 4th quarter (pada 4)')).toBeTruthy();
  expect(screen.getByText('None of your planets sit in Mrigashira, so your 2nd house leads this reading.')).toBeTruthy();
});

it('identifies Rahu in Dodge’s matching Ashlesha quarter', () => {
  detail('dodge');
  expect(screen.getByText(/Rahu \(same quarter\) sits in your 3rd house/)).toBeTruthy();
});

it('shows the star, with no band, chart, buying check or house when time is unknown', () => {
  const { container } = detail('unknown');
  expect(screen.getByRole('heading', { name: 'Toyota’s star is Uttara Phalguni' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Add birth time' }).getAttribute('href')).toBe('/more/me/family');
  expect(container.querySelector('.car-chart, .car-pill, .car-meaning, .car-checks')).toBeNull();
});

it('uses the Kannada star spelling and noun forms throughout the Toyota detail', async () => {
  const reading = (await feed('toyota', false, 'kn')).feed!.detail!;
  render(<CarDetail reading={reading} locale="kn" person="Asha" href={href} />);
  expect(screen.getByText('ಉತ್ತರಫಲ್ಗುಣಿ ನಕ್ಷತ್ರದಲ್ಲಿ ನಿಮ್ಮ ಗ್ರಹಗಳು')).toBeTruthy();
  expect(screen.getByText('ಉತ್ತರಫಲ್ಗುಣಿ — ಸ್ನೇಹ, ಉದಾರ ಆಶ್ರಯದಾತರು ಮತ್ತು ಕೊಟ್ಟ ಮಾತು ಉಳಿಸಿಕೊಳ್ಳುವುದಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ನಕ್ಷತ್ರ.')).toBeTruthy();
  expect(screen.getByText('ಈ ನಕ್ಷತ್ರ ಸ್ನೇಹ, ಉದಾರ ಆಶ್ರಯದಾತರು ಮತ್ತು ಕೊಟ್ಟ ಮಾತುಗಳ ಕಡೆಗೆ ಹೆಚ್ಚು ಗಮನ ತರಬಹುದು.')).toBeTruthy();
});

it('expands and focuses the first new row, groups by area, and handles an unmatched search', () => {
  const { container } = render(<CarList locale="en" name="Asha" rows={rows} base="/more/brands" href={href} rising="Taurus" />);
  const popular = screen.getByRole('heading', { name: 'Popular in India' }).closest('section')!;
  expect(within(popular).getAllByRole('link')).toHaveLength(10);
  fireEvent.click(screen.getByRole('button', { name: 'Show all 30 ›' }));
  const supportive = screen.getByRole('heading', { name: 'Supportive for you' }).closest('section')!;
  const links = within(supportive).getAllByRole('link');
  expect(links).toHaveLength(30);
  expect(document.activeElement).toBe(links[4]);
  fireEvent.click(screen.getByRole('button', { name: 'By life area' }));
  expect(screen.getByText('Your 1st house')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Popular in India' })).toBeNull();
  for (const link of container.querySelectorAll('.car-row')) {
    expect(link.getAttribute('href')).toMatch(/^\/more\/brands\//);
    expect(link.querySelector('small')?.textContent).toMatch(/^(May draw more attention to|May have some connection to) this area/);
  }
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Citroen' } });
  expect(screen.getByRole('link', { name: /^Citroën/ })).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Zentro' } });
  expect(screen.getByText('We have not matched “Zentro” yet')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'See all 68 car brands ›' }));
  expect(screen.getByText('Your 1st house')).toBeTruthy();
});

it('hides zero counts and retries a failed load', () => {
  render(<CarList locale="en" name="Asha" rows={rows.filter(row => row.band === 'supportive')} base="/more/brands" href={href} />);
  expect(screen.queryByRole('button', { name: 'Take care' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Steady' })).toBeNull();
  const retry = vi.fn();
  render(<CarLoadState locale="en" retry={retry} />);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledTimes(1);
});

it('attributes only AI prose that passes the existing wording filter', () => {
  const safe = detail('maruti', 'You can consider comfort and reviews.');
  expect(screen.getByText('✦ AI')).toBeTruthy();
  safe.unmount();
  const unsafe = detail('maruti', 'This brand will guarantee luck.');
  expect(unsafe.container.textContent).not.toContain('✦');
});

it('has a localized draft for every new copy key and passes the wording check', () => {
  for (const key of brandsV3Keys) {
    const values = (['en', 'kn', 'hi'] as const).map(locale => brandsCatalogue(locale).text(key));
    expect(values.every(value => value && !unsupportedBrandWording.test(value)), key).toBe(true);
    expect(values[1], key).toMatch(/\p{Script=Kannada}/u);
    expect(values[2], key).toMatch(/\p{Script=Devanagari}/u);
  }
});


it('keeps Vehicle comfort distinct from the brand list and uses the real computed Asha result', async () => {
  const { feed: cars } = await feed();
  const comfort = cars && 'comfort' in cars ? cars.comfort : null;
  const { container } = render(<CarList locale="en" name="Asha" rows={rows} base="/more/brands" href={href} comfort={comfort} />);
  const card = container.querySelector('#vehicle-comfort')!;
  const search = screen.getByRole('searchbox');
  expect(container.querySelector('.car-hero')?.nextElementSibling).toBe(card);
  expect(card.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(card as HTMLElement).getByText('Supportive')).toBeTruthy();
  expect(card.querySelectorAll('.car-comfort-mark[data-tone=good]')).toHaveLength(2);
  expect(card.textContent).toContain('Mars and Saturn share Venus’s sign in your D16.');
  fireEvent.click(within(card as HTMLElement).getByText('How this works'));
  expect(card.querySelector('details')?.open).toBe(true);
});

it('renders the compact detail link for a shown reading and hides it for approximate time', async () => {
  const link = '/more/brands/cars#vehicle-comfort';
  const { feed: cars } = await feed();
  const comfort = cars && 'comfort' in cars ? cars.comfort : null;
  const hidden = { state: 'hidden', band: null, checks: [], venusIsFourthLord: false,
    modifier: [], hiddenReason: 'approximate_time' } satisfies VehicleComfort;
  const props = { reading: readings.maruti, locale: 'en', person: 'Asha', href } as const;
  const { rerender } = render(<CarDetail {...props} comfort={comfort} comfortHref={link} />);
  expect(screen.getByRole('link', { name: /Vehicle comfort for you/ }).getAttribute('href')).toBe(link);
  rerender(<CarDetail {...props} comfort={hidden} />);
  expect(screen.queryByText('Vehicle comfort for you')).toBeNull();
  expect(screen.queryByText('How Vehicle comfort was worked out')).toBeNull();
});

it('shows an exact-time prompt with an edit link when comfort is withheld', () => {
  render(<ComfortCard locale="en" timeHref="/more/me/family" comfort={{
    state: 'hidden', band: null, checks: [], venusIsFourthLord: false, modifier: [], hiddenReason: 'unstable_core',
  }} />);
  expect(screen.getByText('Needs an exact birth time')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Add or check birth time' }).getAttribute('href')).toBe('/more/me/family');
  expect(screen.queryByText('Supportive')).toBeNull();
});
