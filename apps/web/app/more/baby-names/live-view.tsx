'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { brandsNamesCopy, catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, SegmentedControl, Sheet } from '@bhava360/ui';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { addSaved, listSaved, removeSaved, savedChangeEvent, type SavedItems } from '../../saved/store';
import { Action, Consent, FilterChip, Mandala, Note, Pill, Row } from './chrome';
import { useSoundLabel } from './sound-labels';
import { format } from './copy';
import { LiveNameReport, type CheckedName } from './live-name-report';
import { LiveNameCheck } from './live-name-check';
import { liveBirth } from './live-copy';
import type { View } from './baby-names';
import type { GenderChoice, LiveEntry, LiveNames } from './live';

const pageSize = 20;
const rareSounds: Readonly<Record<string, readonly string[]>> = {
  Nga: ['Gha', 'Ku'],
  Yi: ['Yu', 'Ya'],
  Vo: ['Ve', 'Ka'],
  Vu: ['Vi', 'Va'],
  Bhe: ['Bho', 'Ja'],
};

export function LiveNamesView({ locale, initial, data, unavailable, openProfiles, openPreview, gender, onGenderChange, refreshProfile }: {
  locale: Locale;
  initial: View;
  data: LiveNames | null;
  unavailable?: ReactNode;
  openProfiles: () => void;
  openPreview: () => void;
  gender: GenderChoice;
  onGenderChange: (gender: GenderChoice) => void;
  refreshProfile?: () => void;
}) {
  const c = catalogue(locale);
  const soundLabel = useSoundLabel();
  const copy = brandsNamesCopy(locale);
  const [view, setView] = useState<View>(initial === 'results' ? 'input' : initial);
  const [mode, setMode] = useState<'born' | 'due'>('born');
  const [date, setDate] = useState('');
  const [due, setDue] = useState<LiveNames | null>(null);
  const [dateAttempt, retryDate] = useState(0);
  const [dateStatus, setDateStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [report, setReport] = useState<CheckedName>();
  const [checkRevision, resetCheck] = useState(0);
  const [pada, setPada] = useState<number>();
  const [origin, setOrigin] = useState('');
  const [numerologyOnly, setNumerologyOnly] = useState(false);
  const [length, setLength] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const [query, setQuery] = useState('');
  const [reverse, setReverse] = useState(false);
  const [savedItems, setSaved] = useState<SavedItems['name'][]>([]);
  const saved = [...new Set(savedItems.map(item => item.title))];
  const [picks, setPicked] = useState<string[]>([]);
  const picked = picks.filter(name => saved.includes(name));
  const [detail, setDetail] = useState<string>();
  const [notice, setNotice] = useState('');
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  const profileId = data?.profileId;
  const feed = data?.feed;
  const result = mode === 'due' ? due?.feed : feed;
  const birthPada = feed?.exactSound ? feed.pada ?? undefined : undefined;
  const selectedPada = pada ?? birthPada;
  const selectedSound = selectedPada === undefined ? null : feed?.sounds?.[selectedPada - 1];
  const availableNames = result?.names;
  const dictionary = availableNames ?? [];
  const entry = (name: string) => (availableNames ?? feed?.names)?.find(row => row.spelling === name);
  const meaning = (row?: LiveEntry) => row?.meanings[locale] ?? row?.meanings.en;
  const meaningLanguage = (row?: LiveEntry) => row?.meanings[locale] ? locale : 'en';
  const birth = data && liveBirth(data, locale);
  const localize = (path: string) => path + '?lang=' + locale;
  const routes = { home: localize('/'), chart: localize('/chart'), planning: localize('/planning'), ask: localize('/ask'), more: localize('/more') };

  useEffect(() => {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
    const synthesis = window.speechSynthesis;
    function chooseVoice() {
      const voices = synthesis.getVoices().filter(candidate => candidate.localService);
      setVoice(voices.find(candidate => candidate.lang === 'en-IN')
        ?? voices.find(candidate => candidate.lang.startsWith('en')) ?? voices[0]);
    }
    chooseVoice();
    synthesis.addEventListener('voiceschanged', chooseVoice);
    return () => synthesis.removeEventListener('voiceschanged', chooseVoice);
  }, []);

  useEffect(() => {
    if (!profileId) return;
    function sync() {
      if (profileId) setSaved(listSaved('name', profileId));
    }
    sync();
    window.addEventListener(savedChangeEvent, sync);
    return () => window.removeEventListener(savedChangeEvent, sync);
  }, [profileId]);

  useEffect(() => {
    if (mode !== 'due' || !date || !profileId) return;
    setDateStatus('loading');
    const request = new AbortController();
    const params = new URLSearchParams({ profile: profileId, lang: locale, due: date });
    async function load() {
      try {
        const response = await consumerFetch('baby-names?' + params, { signal: request.signal, cache: 'no-store' });
        if (!response.ok) throw new Error();
        const value: LiveNames = await response.json();
        if (request.signal.aborted) return;
        if (value.profileId !== profileId) throw new Error();
        setDue(value);
        setDateStatus('idle');
      } catch {
        if (!request.signal.aborted) setDateStatus('error');
      }
    }
    void load();
    return () => request.abort();
  }, [date, dateAttempt, locale, mode, profileId]);

  function go(next: View) {
    setDetail(undefined);
    setNotice('');
    setView(next);
    window.scrollTo(0, 0);
  }

  function toggleSave(name: string) {
    if (!profileId) return;
    const removing = saved.includes(name);
    const ok = removing
      ? listSaved('name', profileId).filter(item => item.title === name)
          .every(item => removeSaved('name', profileId, item.id))
      : addSaved('name', profileId, { id: name, title: name });
    if (!ok) setNotice(copy.namesSaveError);
    else if (removing) setPicked(items => items.filter(item => item !== name));
  }

  function pick(name: string) {
    setPicked(picked.includes(name) ? picked.filter(item => item !== name)
      : picked.length < 3 ? [...picked, name] : picked);
  }

  const sort = (names: string[]) => names.sort((a, b) => (reverse ? -1 : 1) * a.localeCompare(b, locale));
  const soundScope = dictionary.filter(row => selectedSound && row.sounds.includes(selectedSound)
    && (gender === 'any' || row.gender === gender || row.gender === 'unisex'));
  const rareSound = selectedSound ? rareSounds[selectedSound] : undefined;
  const nearbySounds = (feed?.sounds ?? []).filter(sound => sound !== selectedSound
    && dictionary.some(row => row.sounds.includes(sound)
      && (gender === 'any' || row.gender === gender || row.gender === 'unisex')));
  const preferredSounds = nearbySounds.filter(sound => rareSound?.includes(sound));
  const soundAlternatives = preferredSounds.length ? preferredSounds : nearbySounds;
  const originOptions = [
    { key: 'Sanskrit', label: c.namesSanskrit },
    { key: 'Kannada', label: c.namesKannada },
    { key: 'Hindi', label: c.namesOriginHindi },
    { key: 'Tamil', label: c.namesOriginTamil },
    { key: 'Telugu', label: c.namesOriginTelugu },
  ];
  const originOf = (row: LiveEntry) => originOptions.find(({ key }) => key === row.origin)?.key ?? 'Other';
  const origins = [...originOptions, { key: 'Other', label: c.namesOther }]
    .filter(({ key }) => soundScope.some(row => originOf(row) === key));
  const lengthOf = (name: string) => {
    const letters = name.replace(/[^a-z]/gi, '').length;
    return letters <= 5 ? 'short' : letters <= 7 ? 'medium' : 'long';
  };
  const bornResults = sort(soundScope.filter(row =>
    (!origin || originOf(row) === origin) && (!length || lengthOf(row.spelling) === length)
      && (!numerologyOnly || row.fitsNumerology),
  ).map(row => row.spelling));
  const search = query.trim().toLowerCase();
  const dueResults = sort(dictionary.filter(row =>
    search ? row.spelling.toLowerCase().includes(search) : row.opening,
  ).map(row => row.spelling));

  function resetFilters() {
    setOrigin('');
    setLength('');
    setNumerologyOnly(false);
    setLimit(pageSize);
  }

  function chooseGender(next: GenderChoice) {
    onGenderChange(next);
    resetFilters();
  }

  function saveButton(name: string) {
    return <button className="names-heart" type="button" aria-label={format(c.namesSave, { name })}
      aria-pressed={saved.includes(name)} onClick={() => toggleSave(name)}>
      <GlyphIcon name="heart" size={23} />
    </button>;
  }

  function nameRow(name: string, short = false) {
    const row = entry(name);
    return <li className="names-name-row" key={name} data-picked={short ? picked.includes(name) : undefined}>
      {short && <button type="button" className="names-pick" aria-label={format(c.namesPick, { name })}
        aria-pressed={picked.includes(name)} onClick={() => pick(name)}><span /></button>}
      <button type="button" className="names-name-content" onClick={() => setDetail(name)}>
        <span className="names-name-title"><strong className="display" lang="en">{name}</strong></span>
        {meaning(row) && <span className="names-meaning" lang={meaningLanguage(row)}>{meaning(row)}</span>}
        {row?.nameNumber != null && <span className="names-meaning">
          {format(c.namesNameNumber, { n: row.nameNumber })}
        </span>}
        {(short || mode === 'due') && row?.opening && <span className="names-pills"><Pill>{row.opening}</Pill></span>}
      </button>
      {saveButton(name)}
    </li>;
  }

  function soundCard(star: string, sounds: readonly string[], interactive = false) {
    return <section className="names-panel names-hero names-sound" key={star}>
      <Mandala />
      <div className="names-eyebrow">{c.namesStarting}</div>
      <h2 className="display">{star}</h2>
      <div className="names-pills">
        {sounds.map((option, index) => interactive
          ? <FilterChip key={index} selected={index + 1 === selectedPada} onClick={() => {
              setPada(index + 1);
              resetFilters();
            }}>{sounds.indexOf(option) === sounds.lastIndexOf(option)
              ? soundLabel(option)
              : soundLabel(option) + ' · ' + format(c.namesPada, { n: index + 1 })}</FilterChip>
          : <Pill key={option}>{soundLabel(option)}</Pill>)}
      </div>
    </section>;
  }

  const profile = data && birth && <section className="names-panel names-hero names-profile-hero">
    <Mandala />
    <div className="names-baby-avatar"><GlyphIcon name="baby" size={41} /></div>
    <h2>{data.name}</h2>
    <p>{birth.summary}</p>
    <Action secondary icon="swap" onClick={openProfiles}>{c.namesLiveChooseChild}</Action>
  </section>;
  const birthSounds = feed?.sounds?.length
    ? soundCard(feed.pada ? feed.star + ' · ' + format(c.namesPada, { n: feed.pada })
      : format(copy.namesPossibleStar, { star: feed.star }), feed.sounds, true)
    : <Note>{copy.namesNoSounds}</Note>;
  const timeNote = data?.timePrecision !== 'known' && <Note>{copy.namesEnterTime}</Note>;
  const dueSounds = due?.feed?.dueStars.map(row => soundCard(row.star, [...new Set(row.sounds)]));
  const otherPada = birthPada !== undefined && selectedPada !== undefined && selectedPada !== birthPada;
  const activeDetail: LiveEntry | undefined = detail ? entry(detail) : undefined;
  const comparison = [
    { label: c.namesMeaning, values: picked.map(name => meaning(entry(name))) },
    { label: c.namesStarting, values: picked.map(name => entry(name)?.opening) },
  ].filter(fact => fact.values.every(Boolean));
  const back = view === 'compare' ? 'shortlist' : view === 'shortlist' ? mode === 'due' && due ? 'results' : initial === 'profile' ? 'profile' : 'input' : view === 'results' || view === 'profile' ? 'input' : null;
  const title = view === 'profile' ? data?.name ?? c.namesProfile : view === 'shortlist' ? c.namesShortlist : view === 'compare' ? c.namesCompare : c.namesTitle;

  function closeReport() {
    setReport(undefined);
    window.scrollTo(0, 0);
  }

  return <main className="phone-shell names-page" lang={locale} data-view={report ? 'report' : view} data-live-born={!report && view === 'input' && mode === 'born' && !!data ? true : undefined}>
    <header className="names-header">
      {report ? <button className="names-back" type="button" aria-label={c.namesBack} onClick={closeReport}><GlyphIcon name="back" size={25} /></button>
        : back ? <button className="names-back" type="button" aria-label={c.namesBack} onClick={() => go(back)}><GlyphIcon name="back" size={25} /></button>
        : <a className="names-back" href={routes.more} aria-label={c.namesBack}><GlyphIcon name="back" size={25} /></a>}
      <h1>{report ? c.rptTitle : title}</h1>
    </header>
    {report && data && <LiveNameReport locale={locale} child={data.name} value={report}
      onSeeNames={() => {
        setPada(birthPada);
        resetFilters();
        closeReport();
        requestAnimationFrame(() => (document.querySelector('.names-suggestions') ?? document.querySelector('.names-gender'))?.scrollIntoView());
      }}
      onAnother={() => {
        resetCheck(revision => revision + 1);
        closeReport();
        requestAnimationFrame(() => document.getElementById('names-check-spelling')?.focus({ preventScroll: true }));
      }} />}
    <div className="names-content" hidden={Boolean(report)}>
      {unavailable}
      {data && (view === 'input' || view === 'profile') && <>
        {view === 'input' && <>
          {mode === 'due' && <p className="names-intro">{c.namesLiveIntro}</p>}
          <SegmentedControl label={c.namesInputMode} value={mode}
            options={[{ key: 'born', label: c.namesBorn }, { key: 'due', label: c.namesDue }]}
            onChange={next => {
              if (next === 'due' && date && !due) setDateStatus('loading');
              setMode(next);
            }} />
        </>}
        {view === 'input' && mode === 'born' && birth && <div className="names-panel names-active-child">
          <Row icon="baby" tone="rose" title={data.name} detail=""
            href={localize('/more/baby-names/profile')} />
        </div>}
        {view === 'profile' && profile}
        {mode === 'born' && <section className="names-gender">
          <h2>{c.namesGenderQuestion}</h2>
          <SegmentedControl<GenderChoice> label={c.namesGenderQuestion}
            value={gender} options={[
              { key: 'boy', label: c.namesBoy }, { key: 'girl', label: c.namesGirl },
            ]} onChange={chooseGender} />
        </section>}
        {mode === 'born' && feed && profileId && <LiveNameCheck key={checkRevision} profile={profileId} locale={locale} onRefreshProfile={refreshProfile} onReport={value => {
          setReport(value);
          window.scrollTo(0, 0);
        }}
          canChoosePada={!!feed.sounds?.length} pada={birthPada === undefined ? selectedPada : undefined} />}
        {mode === 'due' && view === 'input' ? <>
          <label className="names-search" htmlFor="names-due">{c.namesDue}
            <input id="names-due" type="date" value={date} onChange={event => {
              setDate(event.target.value);
              setDateStatus(event.target.value ? 'loading' : 'idle');
              setDue(null);
            }} />
          </label>
          {dateStatus === 'loading' ? <p role="status">{copy.namesLoadingDate}</p>
            : dateStatus === 'error' ? <>
              <Note>{copy.namesRetryDate}</Note>
              <Action secondary onClick={() => retryDate(attempt => attempt + 1)}>{c.homeLiveRetry}</Action>
            </>
              : !date ? <Note>{copy.namesChooseDate}</Note>
                : <><Note>{dueSounds?.length ? copy.namesDueRange : copy.namesNoSounds}</Note>{dueSounds}</>}
        </> : birthSounds}
        {mode === 'born' && gender && feed?.sounds?.length ? <section className="names-suggestions">
          {otherPada && <Note>{format(c.namesLiveOtherPada, {
            star: feed.star, pada: format(c.namesPada, { n: selectedPada }),
          })}</Note>}
          {!selectedSound && <Note>{c.namesLiveChooseSound}</Note>}
          {selectedSound && (!availableNames ? <Note>{copy.namesNoDictionary}</Note> : <>
            {rareSound && <Note>{soundAlternatives.length
              ? format(c.namesRareStartingSound, {
                  sound: soundLabel(selectedSound),
                  alternatives: soundAlternatives.map(soundLabel).join(', '),
                })
              : format(c.namesRareStartingSoundOnly, { sound: soundLabel(selectedSound) })}
            </Note>}
            <div className="names-result-tools">
            <details className="names-live-filter-disclosure">
              <summary className="names-chip">
                {c.namesFilters}<GlyphIcon name="chev" size={16} />
              </summary>
              <div className="names-live-filters">
                <label>{c.namesFor}
                  <select value={gender} onChange={event => {
                    const choice = event.target.value;
                    if (choice === 'boy' || choice === 'girl' || choice === 'any') chooseGender(choice);
                  }}>
                    <option value="boy">{c.namesBoy}</option>
                    <option value="girl">{c.namesGirl}</option>
                    <option value="any">{c.namesAny}</option>
                  </select>
                </label>
                {origins.length > 0 && <label>{c.namesOrigin}
                  <select value={origin} onChange={event => { setOrigin(event.target.value); setLimit(pageSize); }}>
                    <option value="">{c.namesAll}</option>
                    {origins.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>}
                <label>{c.namesLength}
                  <select value={length} onChange={event => { setLength(event.target.value); setLimit(pageSize); }}>
                    <option value="">{c.namesAll}</option>
                    <option value="short">{c.namesShort}</option>
                    <option value="medium">{c.namesMedium}</option>
                    <option value="long">{c.namesLong}</option>
                  </select>
                </label>
                {feed.lifePathNumber != null && <FilterChip selected={numerologyOnly} onClick={() => {
                  setNumerologyOnly(!numerologyOnly);
                  setLimit(pageSize);
                }}>{c.namesFitsNumerology}</FilterChip>}
                <FilterChip selected={reverse} onClick={() => { setReverse(!reverse); setLimit(pageSize); }}>
                  {reverse ? copy.namesSortReverse : c.namesSort}
                </FilterChip>
              </div>
            </details>
            <strong className="names-meta" role="status">{format(c.namesLiveResultCount, { n: bornResults.length })}</strong>
            </div>
            {bornResults.length ? <ul className="names-panel names-name-list">
              {bornResults.slice(0, limit).map(name => nameRow(name))}
            </ul> : <Note>{c.namesLiveNoMatches}</Note>}
            {bornResults.length > limit && <Action secondary onClick={() => setLimit(limit + pageSize)}>
              {c.namesLiveShowMore}
            </Action>}
          </>)}
        </section> : null}
        <div className="names-actions">
          {mode === 'due' && due?.feed && <Action onClick={() => go('results')}>{c.namesBrowse}</Action>}
          <Action secondary icon="heart" onClick={() => go('shortlist')}>{c.namesShortlist}</Action>
        </div>
        {view === 'input' && mode === 'born' && <p className="names-intro">{c.namesLiveIntro}</p>}
        <Consent c={c} />
        {mode === 'born' && timeNote}
        {view === 'input' && mode === 'born' && birth && <section>
          <h2>{c.namesDate}</h2>
          <div className="names-panel">
            {birth.day && <Row field icon="calday" title={c.namesDate} detail={birth.day} />}
            {birth.time && <Row field icon="clock" title={c.namesTime} detail={birth.time} />}
            <Row field icon="pin" title={c.namesPlace} detail={birth.place} />
          </div>
        </section>}
        {view === 'input' && birth && <>
          <section>
            <h2>{c.namesProfile}</h2>
            <div className="names-panel">
              {mode === 'due' && <Row icon="baby" tone="rose" title={data.name} detail={birth.summary}
                href={localize('/more/baby-names/profile')} />}
              <Row icon="swap" title={c.namesLiveChooseChild} detail="" onClick={openProfiles} />
              <Row icon="baby" title={c.birthPreview} detail="" onClick={openPreview} />
            </div>
          </section>
        </>}
      </>}
      {data && view === 'results' && <>
        {dueSounds}
        {availableNames && <section>
          <h2><label htmlFor="names-spelling">{copy.namesFindSpelling}</label></h2>
          <div className="names-search">
            <GlyphIcon name="search" size={19} />
            <input id="names-spelling" type="search" value={query} onChange={event => setQuery(event.target.value)} />
          </div>
        </section>}
        <div className="names-actions">
          <FilterChip selected={reverse} onClick={() => setReverse(!reverse)}>{reverse ? copy.namesSortReverse : c.namesSort}</FilterChip>
          <Action secondary icon="heart" onClick={() => go('shortlist')}>{c.namesShortlist}</Action>
        </div>
        {dueResults.length ? <>
          <strong className="names-meta" role="status">{format(c.namesLiveResultCount, { n: dueResults.length })}</strong>
          <ul className="names-panel names-name-list">{dueResults.map(name => nameRow(name))}</ul>
        </>
          : <Note>{availableNames ? copy.namesTrySound : copy.namesNoDictionary}</Note>}
      </>}
      {data && view === 'shortlist' && <section className="names-shortlist">
        <p className="names-intro">{c.namesPickThree}</p>
        {saved.length ? <>
          <div className="names-meta">
            <strong role="status">{format(c.namesPicked, { n: picked.length })}</strong>
            <FilterChip selected={reverse} onClick={() => setReverse(!reverse)}>{reverse ? copy.namesSortReverse : c.namesSort}</FilterChip>
          </div>
          <ul className="names-panel names-name-list">{sort([...saved]).map(name => nameRow(name, true))}</ul>
          <Action onClick={() => picked.length >= 2 ? go('compare') : setNotice(copy.namesCompareMinimum)}>{c.namesCompare}</Action>
        </> : <Note>{copy.namesEmptySaved}</Note>}
        <p className="names-hint">{copy.namesOnDevice}</p>
      </section>}
      {data && view === 'compare' && <section className="names-comparison" aria-label={c.namesCompare}>
        {picked.length < 2 ? <Note>{copy.namesCompareMinimum}</Note> : <div className="names-panel"><table className="names-table">
          <thead><tr>{picked.map(name => <th key={name} scope="col"><strong className="display" lang="en">{name}</strong></th>)}</tr></thead>
          {comparison.map(({ label, values }) => <tbody key={label}>
            <tr><th colSpan={picked.length} scope="rowgroup">{label}</th></tr>
            <tr>{values.map((value, index) => <td key={picked[index]}>{value}</td>)}</tr>
          </tbody>)}
        </table>{!comparison.length && <Note>{copy.namesNoMeaning}</Note>}</div>}
      </section>}
      <footer>{c.footer}</footer>
    </div>
    <BottomNav floating active="more" hrefs={routes} label={c.navigation}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    <Sheet open={!!(detail || notice)} title={detail ?? title} closeLabel={c.closeSheet}
      onClose={() => { setDetail(undefined); setNotice(''); }}>
      {notice && <Note>{notice}</Note>}
      {detail && <div className="names-detail">
        {meaning(activeDetail) ? <section className="names-detail-card">
          <h3 className="display">{c.namesMeaning}</h3>
          <p lang={meaningLanguage(activeDetail)}>{meaning(activeDetail)}</p>
          <p>{copy.namesSpellingNote}</p>
        </section> : <Note>{copy.namesNoMeaning}</Note>}
        {mode === 'born' && activeDetail?.different && <Note>{copy.namesDifferentSound}</Note>}
        <div className="names-actions">
          {voice && <Action secondary icon="speak" onClick={() => {
            const utterance = new SpeechSynthesisUtterance(detail);
            utterance.voice = voice;
            utterance.lang = voice.lang;
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(utterance);
          }}>{copy.namesHear}</Action>}
          {saveButton(detail)}
        </div>
      </div>}
    </Sheet>
  </main>;
}
