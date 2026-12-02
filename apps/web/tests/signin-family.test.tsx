import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { SignIn } from '../app/signin/signin';
import { initialFields, birthPayload } from '../app/more/me/family/fields';
import { HomeView } from '../app/home/home';

const c = catalogue('en');

it('only prefills Asha and offers fixtures when the server enables test mode', () => {
  const test = renderToStaticMarkup(<SignIn locale="en" testMode />);
  expect(test).toContain(c.loginTestNote);
  expect(test).toContain('value="9000000001"');
  const ordinary = renderToStaticMarkup(
    <SignIn locale="en" testMode={false} />,
  );
  expect(ordinary).toContain('value=""');
  expect(ordinary).not.toContain(c.loginTestNote);
  expect(ordinary).not.toContain('9000000001');
});

it('keeps the Home headings and adds the sign-in card on a 401', () => {
  const html = renderToStaticMarkup(
    <HomeView
      locale="en"
      planningHref="/planning"
      askHref="/ask"
      view={{
        state: 'empty',
        data: null,
        profiles: [],
        active: null,
        auth: 'signed-out',
      }}
      period="Today"
      select={() => {}}
      setPeriod={() => {}}
      retry={() => {}}
    />,
  );
  expect(html).toContain(c.loginToSeeDay);
  expect(html).toContain('href="/signin?lang=en"');
  expect(html.match(/class="home-heading"/g)).toHaveLength(6);
});

const ravi = {
  ...initialFields,
  name: 'Test Ravi',
  relation: 'partner',
  day: '14',
  month: '3',
  year: '1996',
  hour: '7',
  minute: '15',
  meridiem: 'AM',
  precision: 'known',
  consent: true,
} as const;

it('requires a selected gazetteer result, valid date, precision and checked consent', () => {
  expect(birthPayload(initialFields)).toBeUndefined();
  expect(birthPayload(ravi)).toBeUndefined();
  expect(
    birthPayload({ ...ravi, day: '30', month: '2' }, 'gazetteer-id'),
  ).toBeUndefined();
  expect(
    birthPayload({ ...ravi, consent: false }, 'gazetteer-id'),
  ).toBeUndefined();
  expect(
    birthPayload({ ...ravi, precision: '' }, 'gazetteer-id'),
  ).toBeUndefined();
});

it('maps the typed date, relationship and selected place to the consumer payload', () => {
  expect(birthPayload(ravi, 'gazetteer-id')).toEqual({
    display_name: 'Test Ravi',
    relation: 'partner',
    adult_permission: true,
    local_date: '1996-03-14',
    local_time: '07:15',
    time_precision: 'known',
    place_id: 'gazetteer-id',
  });
});

it('maps 12-hour time, approximate precision and the unknown-time sentinel', () => {
  expect(
    birthPayload(
      { ...ravi, precision: 'approximate', hour: '12' },
      'gazetteer-id',
    ),
  ).toMatchObject({
    local_time: '00:15',
    time_precision: 'approximate',
  });
  expect(
    birthPayload({ ...ravi, meridiem: 'PM' }, 'gazetteer-id'),
  ).toMatchObject({ local_time: '19:15' });
  expect(
    birthPayload(
      { ...ravi, precision: 'unknown', hour: '', minute: '', meridiem: '' },
      'gazetteer-id',
    ),
  ).toMatchObject({
    local_time: '12:00',
    time_precision: 'unknown',
  });
});
