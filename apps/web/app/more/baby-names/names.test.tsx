// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { LiveNamesView } from './live-view';
import { LiveNameCheck } from './live-name-check';
import type { GenderChoice, LiveNames } from './live';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { BabyNamesSample } from './sample-screen';
import { GalleryData } from './gallery-data';
import * as sample from './sample';
import type { ReactNode } from 'react';
import { LiveBabyNames } from './live';
import { format } from './copy';
import { Inputs } from './inputs';
import { Compare, Results } from './results';
import { resultsFor, sharePreview, shortlist, stars } from './sample';
import { Detail, Filters, Share } from './sheets';

const c = catalogue('en');
const noop = () => {};
function renderSample(screen: ReactNode) {
  return renderToStaticMarkup(
    <GalleryData.Provider value={sample}>{screen}</GalleryData.Provider>,
  );
}

it('renders the Born sample under its own More navigation with a profile link', () => {
  const html = renderToStaticMarkup(<BabyNamesSample locale="en" />);
  for (const text of [
    c.namesTitle,
    c.namesDate,
    c.namesBirthDate,
    c.namesBirthTime,
    c.namesPlaceValue,
    c.namesPadaTime,
    c.namesConsent,
    c.namesIdeas,
  ]) {
    expect(html).toContain(text.replaceAll("'", '&#x27;'));
  }
  expect(html).toContain('href="/more/baby-names/profile?lang=en"');
  expect(html).toContain('href="/more?lang=en" aria-current="page"');
  expect(html).not.toContain('SAMPLE · BABY NAMES V1');
});

it('keeps the synthetic profile, languages, and shortlist entry visible', () => {
  const html = renderToStaticMarkup(
    <BabyNamesSample locale="en" initial="profile" />,
  );
  for (const text of [
    c.namesBaby,
    c.namesAdded,
    c.namesStarChip,
    c.namesMoonChip,
    c.namesEdit,
    c.namesLastSaved,
    'ರಾ',
    'रा',
  ]) {
    expect(html).toContain(text);
  }
});

it('renders the eight frozen due-week transitions and all 27 selectable stars', () => {
  function input(mode: 'due' | 'known') {
    return renderSample(
      <Inputs
        c={c}
        mode={mode}
        setMode={noop}
        all={false}
        setAll={noop}
        profileHref="/more/baby-names/profile"
        showResults={noop}
        notice={noop}
      />,
    );
  }
  const due = input('due');
  for (const text of [
    c.namesDueDate,
    c.namesWeekDates,
    c.namesWeekFirst,
    c.namesWeekEighth,
    c.namesReminder,
    c.namesBrowse,
  ]) {
    expect(due).toContain(text);
  }
  const grid = input('known');
  expect(stars).toHaveLength(27);
  for (const [key, sound] of stars) {
    expect(grid).toContain(c[key]);
    expect(grid).toContain(sound);
  }
  expect(grid).toContain('aria-pressed="true"><strong>Chitra');
  expect(grid).toContain(c.namesPickPada);
});

it('keeps exact, all-pada and approved filtered results limited to the fixture', () => {
  expect(Object.values(resultsFor).map((entries) => entries.length)).toEqual([
    12, 16, 10,
  ]);
  const all = renderSample(
    <Results
      c={c}
      scope="all"
      setScope={noop}
      openFilters={noop}
      openShortlist={noop}
      openName={noop}
      notice={noop}
    />,
  );
  for (const text of [
    'Ponnappa',
    'Ritvik',
    'Riyan',
    'Pada 2 · Po',
    'Pada 4 · Ri',
    c.namesInShortlist,
  ])
    expect(all).toContain(text);
  const filters = renderSample(
    <Filters c={c} notice={noop} apply={noop} clear={noop} />,
  );
  for (const text of [
    c.namesStarting,
    c.namesStyle,
    c.namesOrigin,
    c.namesLength,
    c.namesFit,
    c.namesNumbersNote,
    c.namesShowTen,
  ])
    expect(filters).toContain(text);
});

it.each([
  ['Rajeev', 'raa-JEEV', '2', '7', c.dsHarmonious],
  ['Raghav', 'RAA-ghav', '9', '3', c.dsDifferent],
] as const)(
  'shows %s with its approved numbers without the admin row',
  (name, sound, chaldean, pythagorean, fit) => {
    const html = renderSample(
      <Detail c={c} name={name} notice={noop} compare={noop} />,
    );
    for (const text of [
      name,
      sound,
      c.namesReview,
      fit,
      '>' + chaldean + '</dd>',
      '>' + pythagorean + '</dd>',
    ])
      expect(html).toContain(text);
    expect(html).not.toContain(c.namesHow);
  },
);

it('renders only the four saved names and the approved comparison', () => {
  expect(shortlist.map((entry) => entry.en)).toEqual([
    'Raghav',
    'Rajeev',
    'Ranna',
    'Rishi',
  ]);
  const saved = renderToStaticMarkup(
    <BabyNamesSample locale="en" initial="shortlist" />,
  );
  expect(saved).toContain('3 of 3 picked');
  const compare = renderSample(
    <Compare c={c} notice={noop} openShare={noop} />,
  );
  expect(compare).toContain(c.namesCompareNote);
  expect(compare).toMatch(/Rajeev.*Ranna.*Raghav/);
  expect(compare).not.toContain('Rishi');
});

it.each(['en', 'kn', 'hi'] as const)(
  'keeps the %s share preview free of birth date, time, and place',
  (locale) => {
    const local = catalogue(locale);
    const preview = sharePreview(locale, true);
    for (const secret of [
      local.namesBirthDate,
      local.namesBirthTime,
      local.namesBengaluru,
    ])
      expect(preview).not.toContain(secret);
    for (const entry of shortlist)
      expect(preview).toContain(entry[locale] + ': ' + local[entry.meaning]);
    expect(sharePreview(locale, false)).not.toContain(local.namesRajeevMeaning);
    const html = renderSample(
      <Share c={local} locale={locale} notice={noop} />,
    );
    expect(html).toContain('aria-checked="false"');
    expect(html).toContain(local.namesSharePrivacy);
  },
);

it('renders each entry point without making a request', () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  try {
    for (const initial of [
      'input',
      'profile',
      'results',
      'shortlist',
    ] as const) {
      renderToStaticMarkup(<BabyNamesSample locale="kn" initial={initial} />);
    }
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});

it('keeps the Try once sheet closed on the first render', () => {
  const html = renderToStaticMarkup(<LiveBabyNames locale="en" view="input" />);
  expect(html).toContain(c.namesTitle);
  expect(html).not.toContain(c.birthPreviewCopy);
  expect(html).toContain('<dialog');
  expect(html).not.toMatch(/<dialog[^>]*\sopen(?:[=\s>])/);
});

it('prioritizes suggestions and supports origin, numerology, the name check and shortlist', async () => {
  const names = [
    { spelling: 'Tharun', sounds: ['Tha'], gender: 'boy', origin: 'Sanskrit', nameNumber: 3, meanings: { en: 'Young' } },
    { spelling: 'Thamarai', sounds: ['Tha'], gender: 'girl', origin: 'Tamil', nameNumber: 3, meanings: { en: 'Lotus' } },
    { spelling: 'Thangamani', sounds: ['Tha'], gender: 'unisex', origin: 'Tamil', nameNumber: 6, meanings: { en: 'Golden jewel' } },
    { spelling: 'Punita', sounds: ['Pu'], gender: 'girl', origin: 'Sanskrit', nameNumber: 1, meanings: { en: 'Pure' } },
    { spelling: 'Thasneem', sounds: ['Tha'], gender: 'girl', origin: 'Arabic', nameNumber: 4, meanings: { en: 'A spring' } },
    { spelling: 'Chinnari', sounds: ['Chi'], gender: 'girl', origin: 'Telugu', nameNumber: 7, meanings: { en: 'Little one' } },
  ] as const;
  const data: LiveNames = {
    profileId: 'kabir', name: 'Kabir', city: 'Mumbai', timeZone: 'Asia/Kolkata',
    timePrecision: 'known', birthInstantUtc: '1978-06-09T01:45:00Z',
    instantUtc: '2026-01-01T00:00:00Z', localDate: '2026-01-01',
    feed: {
      star: 'Hasta', pada: 4, rashi: 'Virgo', exactSound: 'Tha',
      sounds: ['Pu', 'Sha', 'Chi', 'Tha'], dueStars: [], lifePathNumber: 3,
      names: names.map(row => ({
        ...row, sounds: [...row.sounds], meanings: { en: row.meanings.en, kn: undefined, hi: undefined },
        fitsNumerology: row.nameNumber === 3, opening: row.sounds[0], exact: row.sounds[0] === 'Tha',
        different: row.sounds[0] !== 'Tha',
      })),
    },
  };
  function Screen() {
    const [gender, onGenderChange] = useState<GenderChoice>('');
    return <LiveNamesView locale="en" initial="input" data={data}
      gender={gender} onGenderChange={onGenderChange} openProfiles={noop} openPreview={noop} />;
  }

  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({
    profileId: 'kabir',
    check: { sound: 'Tha', soundMatch: true, nameNumber: 3, lifePathNumber: 3, fitsNumerology: true },
  }));
  try {
    const { container } = render(<Screen />);
    expect(screen.queryByRole('button', { name: c.namesIdeas })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tha' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('Tharun')).toBeNull();
    const genderPrompt = screen.getByRole('radiogroup', { name: c.namesGenderQuestion });
    expect(within(genderPrompt).getAllByRole('radio')).toHaveLength(2);
    expect(screen.queryByRole('radio', { name: c.namesAny })).toBeNull();
    const spelling = screen.getByRole('textbox', { name: c.namesCheckName });
    expect(genderPrompt.compareDocumentPosition(spelling) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(spelling, { target: { value: 'Thamarai' } });
    fireEvent.click(screen.getByRole('button', { name: c.namesCheckSubmit }));
    await waitFor(() => expect(screen.getByText('This name can start with the pada sound (Tha).')).toBeDefined());
    expect(screen.getByText('This name’s number 3 can match the child’s life-path number 3.')).toBeDefined();
    expect(screen.queryByText('Tharun')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: c.namesBoy }));
    const list = within(container.querySelector('.names-name-list') as HTMLElement);
    expect(list.getByText('Tharun')).toBeDefined();
    expect(list.getByText('Thangamani')).toBeDefined();
    expect(list.queryByText('Thamarai')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: c.namesGirl }));
    expect(list.getByText('Thamarai')).toBeDefined();
    expect(list.getByText('Golden jewel')).toBeDefined();
    expect(list.queryByText('Tharun')).toBeNull();
    expect(list.getByText('Name number 3')).toBeDefined();
    const date = screen.getByRole('heading', { name: c.namesDate });
    expect(container.querySelector('.names-name-list')!.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    container.querySelector<HTMLDetailsElement>('.names-live-filter-disclosure')!.open = true;
    const nameGender = screen.getByRole('combobox', { name: c.namesFor });
    fireEvent.change(nameGender, { target: { value: 'any' } });
    expect(list.getByText('Tharun')).toBeDefined();
    fireEvent.change(nameGender, { target: { value: 'girl' } });
    const origin = screen.getByRole('combobox', { name: c.namesOrigin });
    expect(within(origin).getAllByRole('option').map(option => option.textContent)).toEqual([
      c.namesAll, c.namesOriginTamil, c.namesOther,
    ]);
    fireEvent.change(origin, { target: { value: 'Other' } });
    expect(list.getByText('Thasneem')).toBeDefined();
    expect(list.queryByText('Thamarai')).toBeNull();
    fireEvent.change(origin, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: c.namesFitsNumerology }));
    expect(list.getByText('Thamarai')).toBeDefined();
    expect(list.queryByText('Thangamani')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Chi' }));
    expect(within(screen.getByRole('combobox', { name: c.namesOrigin })).getByRole('option', {
      name: c.namesOriginTelugu,
    })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Pu' }));
    expect(screen.getByText('Another pada of Hasta · Pada 1')).toBeDefined();
    expect(list.getByText('Punita')).toBeDefined();
    const heart = list.getByRole('button', { name: c.namesSave.replace('{name}', 'Punita') });
    fireEvent.click(heart);
    expect(heart.getAttribute('aria-pressed')).toBe('true');

    cleanup();
    data.feed!.sounds = ['Tha', 'Sha', 'Na', 'Tha'];
    render(<Screen />);
    const firstPada = screen.getByRole('button', { name: 'Tha · Pada 1' });
    const birthPada = screen.getByRole('button', { name: 'Tha · Pada 4' });
    expect(birthPada.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(firstPada);
    expect(firstPada.getAttribute('aria-pressed')).toBe('true');
    expect(birthPada.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('radio', { name: c.namesGirl }));
    expect(screen.getByText('Another pada of Hasta · Pada 1')).toBeDefined();

    cleanup();
    data.feed!.sounds = ['Vi', 'Va', 'O', 'Vu'];
    data.feed!.exactSound = 'Vu';
    data.feed!.names!.push({
      spelling: 'Vijaya', sounds: ['Vi'], gender: 'girl', origin: 'Sanskrit', nameNumber: 5,
      meanings: { en: 'Victorious', kn: undefined, hi: undefined },
      fitsNumerology: false, exact: false, opening: 'Vi', different: true,
    });
    render(<Screen />);
    fireEvent.click(screen.getByRole('radio', { name: c.namesGirl }));
    expect(screen.getByText(format(c.namesRareStartingSound, { sound: 'Vu', alternatives: 'Vi' }))).toBeDefined();
    expect(screen.queryByText('Vijaya')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Vi' }));
    expect(screen.getByText('Vijaya')).toBeDefined();
  } finally {
    cleanup();
    localStorage.clear();
    fetch.mockRestore();
  }
});

it.each(['en', 'kn', 'hi'] as const)('fills rare-sound alternatives and handles an empty catalogue in %s', (locale) => {
  const copy = catalogue(locale);
  const data: LiveNames = {
    profileId: 'kabir', name: 'Kabir', city: 'Mumbai', timeZone: 'Asia/Kolkata',
    timePrecision: 'known', birthInstantUtc: '1978-06-09T01:45:00Z',
    instantUtc: '2026-01-01T00:00:00Z', localDate: '2026-01-01',
    feed: {
      star: 'Mrigashira', pada: 2, rashi: 'Taurus', exactSound: 'Vo',
      sounds: ['Ve', 'Vo', 'Ka', 'Ki'], dueStars: [], lifePathNumber: 3,
      names: [{ spelling: 'Kavita', sounds: ['Ka'], gender: 'girl', origin: 'Sanskrit',
        nameNumber: 1, meanings: { en: 'Poetry', kn: undefined, hi: undefined },
        fitsNumerology: false, opening: 'Ka', exact: false, different: true }],
    },
  };
  try {
    const view = (entry: LiveNames) => <LiveNamesView locale={locale} initial="input" data={entry}
      gender="girl" onGenderChange={noop} openProfiles={noop} openPreview={noop} />;
    const { container, rerender } = render(view(data));
    expect(screen.getByText(format(copy.namesRareStartingSound, { sound: 'Vo', alternatives: 'Ka' }))).toBeDefined();
    expect(container.textContent).not.toContain('{alternatives}');
    rerender(view({ ...data, feed: { ...data.feed!, names: [] } }));
    expect(screen.getByText(format(copy.namesRareStartingSoundOnly, { sound: 'Vo' }))).toBeDefined();
    expect(container.textContent).not.toContain('{alternatives}');
    rerender(view(data));
    expect(container.querySelector('.names-name-list')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ka' }));
    expect(screen.getByText('Kavita')).toBeDefined();
  } finally {
    cleanup();
  }
});

it('distinguishes check failures, unreadable characters and the disabled check', async () => {
  const responses = [
    () => new Response('Missing route', { status: 404 }),
    () => Response.json({ error: 'namesCheckProfile' }, { status: 404 }),
    () => Response.json({ error: 'namesCheckUnreadable', character: 'Ω' }, { status: 422 }),
    () => Response.json({ profileId: 'asha', check: null }),
  ];
  const fetch = vi.spyOn(globalThis, 'fetch');
  const refresh = vi.fn();
  try {
    render(<LiveNameCheck profile="asha" locale="en" canChoosePada={false} onReport={noop} onRefreshProfile={refresh} />);
    const input = screen.getByRole('textbox', { name: c.namesCheckName });
    const submit = screen.getByRole('button', { name: c.namesCheckSubmit });
    const messages = [c.namesCheckServer, c.namesCheckProfile, c.namesCheckCharacter.replace('{character}', 'Ω'), c.namesCheckDisabled];
    for (const [index, response] of responses.entries()) {
      fetch.mockResolvedValueOnce(response());
      fireEvent.change(input, { target: { value: index === 2 ? 'ಹಿΩ' : 'Homith' } });
      fireEvent.click(submit);
      await screen.findByText(messages[index]);
      if (index === 1) fireEvent.click(screen.getByRole('button', { name: c.homeLiveRetry }));
    }
    expect(refresh).toHaveBeenCalledOnce();
  } finally {
    fetch.mockRestore();
    cleanup();
  }
});
