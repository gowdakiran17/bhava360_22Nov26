'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { brandsNamesCopy, catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, SegmentedControl, Sheet } from '@bhava360/ui';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { addSaved, listSaved, removeSaved, savedChangeEvent, type SavedItems } from '../../saved/store';
import { Action, Consent, FilterChip, Mandala, Note, Pill, Row } from './chrome';
import { format } from './copy';
import { liveBirth } from './live-copy';
import type { View } from './baby-names';
import type { LiveEntry, LiveNames } from './live';

export function LiveNamesView({ locale, initial, data, unavailable, openProfiles, openPreview }: {
  locale: Locale;
  initial: View;
  data: LiveNames | null;
  unavailable?: ReactNode;
  openProfiles: () => void;
  openPreview: () => void;
}) {
  const c = catalogue(locale);
  const copy = brandsNamesCopy(locale);
  const [view, setView] = useState(initial);
  const [mode, setMode] = useState<'born' | 'due'>('born');
  const [date, setDate] = useState('');
  const [due, setDue] = useState<LiveNames | null>(null);
  const [dateAttempt, retryDate] = useState(0);
  const [dateStatus, setDateStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [all, setAll] = useState(false);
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
  const exact = mode === 'born' ? result?.exactSound : null;
  const availableNames = result?.names ?? feed?.names;
  const dictionary = availableNames ?? [];
  const entry = (name: string) => dictionary.find(row => row.spelling === name);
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
  const results = sort(dictionary.filter(row => query.trim()
    ? row.spelling.toLowerCase().includes(query.trim().toLowerCase())
    : exact && !all ? row.exact : row.opening).map(row => row.spelling));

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
        {row?.meanings[locale] && <span className="names-meaning">{row.meanings[locale]}</span>}
        {row?.opening && <span className="names-pills"><Pill>{row.opening}</Pill></span>}
      </button>
      {saveButton(name)}
    </li>;
  }

  function soundCard(star: string, sounds: readonly string[], primary?: string | null) {
    return <section className="names-panel names-hero names-sound" key={star}>
      <Mandala />
      <div className="names-eyebrow">{c.namesStarting}</div>
      <h2 className="display">{star}</h2>
      <div className="names-pills">
        {sounds.map(sound => <Pill key={sound} tone={primary === sound ? 'dsHarmonious' : undefined}>{sound}</Pill>)}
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
      : format(copy.namesPossibleStar, { star: feed.star }), [...new Set(feed.sounds)], feed.exactSound)
    : <Note>{copy.namesNoSounds}</Note>;
  const timeNote = data?.timePrecision !== 'known' && <Note>{copy.namesEnterTime}</Note>;
  const dueSounds = due?.feed?.dueStars.map(row => soundCard(row.star, [...new Set(row.sounds)]));
  const activeDetail: LiveEntry | undefined = detail ? entry(detail) : undefined;
  const comparison = [
    { label: c.namesMeaning, values: picked.map(name => entry(name)?.meanings[locale]) },
    { label: c.namesStarting, values: picked.map(name => entry(name)?.opening) },
  ].filter(fact => fact.values.every(Boolean));
  const back = view === 'compare' ? 'shortlist' : view === 'shortlist' ? 'results' : view === 'results' || view === 'profile' ? 'input' : null;
  const title = view === 'profile' ? data?.name ?? c.namesProfile : view === 'shortlist' ? c.namesShortlist : view === 'compare' ? c.namesCompare : c.namesTitle;

  return <main className="phone-shell names-page" lang={locale} data-view={view}>
    <header className="names-header">
      {back ? <button className="names-back" type="button" aria-label={c.namesBack} onClick={() => go(back)}><GlyphIcon name="back" size={25} /></button>
        : <a className="names-back" href={routes.more} aria-label={c.namesBack}><GlyphIcon name="back" size={25} /></a>}
      <h1>{title}</h1>
    </header>
    <div className="names-content">
      {unavailable}
      {data && (view === 'input' || view === 'profile') && <>
        {view === 'input' && <>
          <p className="names-intro">{c.namesLiveIntro}</p>
          <SegmentedControl label={c.namesInputMode} value={mode}
            options={[{ key: 'born', label: c.namesBorn }, { key: 'due', label: c.namesDue }]}
            onChange={next => {
              if (next === 'due' && date && !due) setDateStatus('loading');
              setMode(next);
            }} />
        </>}
        {view === 'input' && mode === 'born' && birth && <section>
          <h2>{c.namesDate}</h2>
          <div className="names-panel">
            {birth.day && <Row field icon="calday" title={c.namesDate} detail={birth.day} />}
            {birth.time && <Row field icon="clock" title={c.namesTime} detail={birth.time} />}
            <Row field icon="pin" title={c.namesPlace} detail={birth.place} />
          </div>
        </section>}
        {view === 'profile' ? profile : birth && <>
          <section>
            <h2>{c.namesProfile}</h2>
            <div className="names-panel">
              <Row icon="baby" tone="rose" title={data.name} detail={birth.summary}
                href={localize('/more/baby-names/profile') + '&view=saved'} />
              <Row icon="swap" title={c.namesLiveChooseChild} detail="" onClick={openProfiles} />
              <Row icon="baby" title={c.birthPreview} detail="" onClick={openPreview} />
            </div>
          </section>
        </>}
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
        </> : <>{birthSounds}{timeNote}</>}
        <div className="names-actions">
          {(mode === 'born' || due?.feed) && <Action onClick={() => go('results')}>{mode === 'due' ? c.namesBrowse : c.namesIdeas}</Action>}
          <Action secondary icon="heart" onClick={() => go('shortlist')}>{c.namesShortlist}</Action>
        </div>
        <Consent c={c} />
      </>}
      {data && view === 'results' && <>
        {mode === 'due' ? dueSounds : birthSounds}
        {mode === 'born' && timeNote}
        {availableNames && <section>
          <h2><label htmlFor="names-spelling">{copy.namesFindSpelling}</label></h2>
          <div className="names-search">
            <GlyphIcon name="search" size={19} />
            <input id="names-spelling" type="search" value={query} onChange={event => setQuery(event.target.value)} />
          </div>
        </section>}
        <div className="names-actions">
          {exact && <FilterChip selected={all} onClick={() => setAll(!all)}>{c.namesAllPadas}</FilterChip>}
          <FilterChip selected={reverse} onClick={() => setReverse(!reverse)}>{reverse ? copy.namesSortReverse : c.namesSort}</FilterChip>
          <Action secondary icon="heart" onClick={() => go('shortlist')}>{c.namesShortlist}</Action>
        </div>
        {results.length ? <>
          <strong className="names-meta" role="status">{format(c.namesLiveResultCount, { n: results.length })}</strong>
          <ul className="names-panel names-name-list">{results.map(name => nameRow(name))}</ul>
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
        {activeDetail?.meanings[locale] ? <section className="names-detail-card">
          <h3 className="display">{c.namesMeaning}</h3>
          <p>{activeDetail.meanings[locale]}</p>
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
