import { useContext, useId, useState } from 'react';
import type { Locale } from '@bhava360/i18n';
import type { LiveNames } from './live';
import { liveBirth, liveSounds } from './live-copy';
import { GlyphIcon, SegmentedControl, Toggle } from '@bhava360/ui';
import {
  Action,
  Consent,
  LotusPot,
  Mandala,
  Pill,
  Row,
  ScriptCards,
} from './chrome';
import { format, starKeys, type Copy } from './copy';
import { GalleryData } from './gallery-data';

const padaNumbers = [1, 2, 3, 4] as const;

export type Mode = 'born' | 'due' | 'known';
type OpenNotice = (label: string) => void;

function NamesFor({
  c,
  due,
  notice,
  live,
}: {
  c: Copy;
  due: boolean;
  notice: OpenNotice;
  live?: LiveNames;
}) {
  const selected = due || live ? c.namesAny : c.namesBoy;
  return (
    <section>
      <h2>{c.namesFor}</h2>
      <div className="names-segments" role="group" aria-label={c.namesFor}>
        {[c.namesBoy, c.namesGirl, c.namesAny].map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={selected === option}
            onClick={() => {
              if (live || option !== selected || due) notice(option);
            }}
          >
            {option}
          </button>
        ))}
      </div>
    </section>
  );
}

function StarPicker({
  c,
  live,
  all,
  setAll,
  notice,
}: {
  c: Copy;
  live?: LiveNames;
  all: boolean;
  setAll: (all: boolean) => void;
  notice: OpenNotice;
}) {
  const [search, setSearch] = useState('');
  const id = useId();
  const query = search.trim().toLowerCase();
  const gallery = useContext(GalleryData);
  const active = live?.feed;
  const starOptions =
    gallery?.stars.map(([key, sound]) => ({ name: c[key], sound })) ??
    starKeys.map((key) => ({
      name: c[key],
      sound:
        active?.star === c[key]
          ? (active.sounds?.join(' – ') ?? c.comingSoon)
          : c.comingSoon,
    }));
  const visible = starOptions.filter(
    ({ name, sound }) =>
      !query ||
      name.toLowerCase().includes(query) ||
      sound.toLowerCase().includes(query),
  );
  const selectedStar = gallery ? c[gallery.sample.star] : active?.star;
  const selectedPada = gallery?.sample.pada.n ?? active?.pada;
  return (
    <>
      <section>
        <div className="names-heading">
          <h2>{c.namesPickStar}</h2>
          <span>{starOptions.length}</span>
        </div>
        <label className="names-search" htmlFor={id}>
          <GlyphIcon name="search" size={19} />
          <input
            id={id}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={c.namesSearch}
            placeholder={c.namesSearch}
          />
        </label>
        <div className="names-star-grid">
          {visible.map(({ name, sound }) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === selectedStar}
              onClick={() => {
                if (name !== selectedStar) notice(name);
              }}
            >
              <strong>{name}</strong>
              <small lang="en">{sound}</small>
            </button>
          ))}
        </div>
        {!visible.length && (
          <p className="names-hint" role="status">
            {c.namesNoStars}
          </p>
        )}
      </section>
      <section>
        <h2>{c.namesPickPada}</h2>
        <div className="names-pada-grid">
          {padaNumbers.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={!all && n === selectedPada}
              onClick={() =>
                n === selectedPada
                  ? setAll(false)
                  : notice(format(c.namesPada, { n }))
              }
            >
              <small>{n}</small>
              <strong lang="en">
                {gallery?.padas[n - 1].sound ??
                  active?.sounds?.[n - 1] ??
                  c.comingSoon}
              </strong>
              <span lang="kn">{gallery?.padas[n - 1].kn ?? c.comingSoon}</span>
            </button>
          ))}
          <button type="button" aria-pressed={all} onClick={() => setAll(true)}>
            <small>1–4</small>
            <strong>{c.namesAll}</strong>
            <span>{c.namesPadas}</span>
          </button>
        </div>
        <p className="names-hint">
          {live ? (active?.rashi ?? c.comingSoon) : c.namesRashiNote}
        </p>
      </section>
    </>
  );
}

export function Inputs({
  c,
  locale = 'en',
  live,
  mode,
  setMode,
  all,
  setAll,
  profileHref,
  showResults,
  notice,
}: {
  c: Copy;
  locale?: Locale;
  live?: LiveNames;
  mode: Mode;
  setMode: (mode: Mode) => void;
  all: boolean;
  setAll: (all: boolean) => void;
  profileHref: string;
  showResults: () => void;
  notice: OpenNotice;
}) {
  const gallery = useContext(GalleryData);
  const birth = live && liveBirth(live, locale);
  const week =
    gallery?.dueWeek.map(([star, time, sounds]) => [
      c[star],
      c[time],
      sounds,
    ]) ??
    Array.from({ length: 8 }, () => [c.comingSoon, c.comingSoon, c.comingSoon]);
  const due = mode === 'due';
  const known = mode === 'known';
  return (
    <>
      {!known && (
        <p className="names-intro">{live ? c.namesLiveIntro : c.namesIntro}</p>
      )}
      <SegmentedControl
        label={c.namesInputMode}
        value={mode}
        onChange={setMode}
        options={[
          { key: 'born', label: c.namesBorn },
          { key: 'due', label: c.namesDue },
          { key: 'known', label: c.namesKnown },
        ]}
      />
      {known ? (
        <StarPicker
          c={c}
          live={live}
          all={all}
          setAll={setAll}
          notice={notice}
        />
      ) : (
        <section>
          <h2>{due ? c.namesDue : c.namesDate}</h2>
          <div className="names-panel">
            <Row
              field
              icon="calday"
              title={due ? c.namesDue : c.namesDate}
              detail={
                due
                  ? live
                    ? c.comingSoon
                    : c.namesDueDate
                  : (birth?.day ?? c.namesBirthDate)
              }
              onClick={() => notice(due ? c.namesDue : c.namesDate)}
            />
            {!due && (
              <Row
                field
                icon="clock"
                title={c.namesTime}
                detail={birth?.time ?? c.namesBirthTime}
                onClick={() => notice(c.namesTime)}
              />
            )}
            <Row
              field
              icon="pin"
              title={c.namesPlace}
              detail={
                due && live ? c.comingSoon : (birth?.place ?? c.namesPlaceValue)
              }
              onClick={() => notice(c.namesPlace)}
            />
          </div>
          <p className="names-hint">
            {due ? (live ? c.comingSoon : c.namesDueNote) : c.namesPadaTime}
          </p>
        </section>
      )}
      {due && (
        <section>
          <div className="names-heading">
            <h2>{c.namesWeek}</h2>
            <span>{live ? c.comingSoon : c.namesWeekDates}</span>
          </div>
          <ul className="names-panel names-week">
            {week.map(([star, time, sounds], index) => (
              <li key={index}>
                <div>
                  <strong>{star}</strong>
                  <p>{time}</p>
                </div>
                <span lang="en">{sounds}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <NamesFor c={c} due={due} live={live} notice={notice} />
      {mode === 'born' && (
        <section>
          <h2>{c.namesProfile}</h2>
          <div className="names-panel">
            <Row
              icon="baby"
              tone="rose"
              title={live?.name ?? c.namesBaby + ' · ' + c.namesSon}
              detail={
                birth?.summary ?? gallery?.birthSummary(c) ?? c.comingSoon
              }
              href={profileHref}
            />
            <Consent c={c} />
          </div>
        </section>
      )}
      {due && (
        <div className="names-panel names-switch-row">
          <span className="names-row-icon" data-tone="accent">
            <GlyphIcon name="bell" size={19} />
          </span>
          <strong>{c.namesReminder}</strong>
          <Toggle
            label={c.namesReminder}
            checked={!live}
            onChange={() => notice(c.namesReminder)}
          />
        </div>
      )}
      <Action onClick={due ? () => notice(c.namesBrowse) : showResults}>
        {due ? c.namesBrowse : c.namesIdeas}
      </Action>
    </>
  );
}

export function Profile({
  c,
  locale = 'en',
  live,
  openProfiles,
  resultsHref,
  shortlistHref,
  notice,
}: {
  c: Copy;
  locale?: Locale;
  live?: LiveNames;
  openProfiles?: () => void;
  resultsHref: string;
  shortlistHref: string;
  notice: OpenNotice;
}) {
  const gallery = useContext(GalleryData);
  const feed = live?.feed;
  const pada = gallery?.sample.pada.n ?? feed?.pada;
  return (
    <>
      <section className="names-panel names-hero names-profile-hero">
        <Mandala />
        <div
          className="names-baby-avatar"
          {...(live && {
            role: 'button',
            tabIndex: 0,
            'aria-label': c.dsSwitch,
            onClick: openProfiles,
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openProfiles?.();
              }
            },
          })}
        >
          <GlyphIcon name="baby" size={41} />
        </div>
        <h2>{live?.name ?? c.namesBaby}</h2>
        <p>
          {live ? liveBirth(live, locale).summary : gallery!.birthSummary(c)}
          <br />
          {live ? c.comingSoon : c.namesAdded}
        </p>
        <div className="names-pills">
          <Pill tone="accent">
            {live
              ? feed
                ? format(c.namesLiveStar, { star: feed.star })
                : c.comingSoon
              : c.namesStarChip}
          </Pill>
          <Pill tone="accent">
            {pada ? format(c.namesPada, { n: pada }) : c.comingSoon}
          </Pill>
          <Pill tone="accent">
            {live
              ? feed
                ? format(c.namesLiveMoon, { rashi: feed.rashi })
                : c.comingSoon
              : c.namesMoonChip}
          </Pill>
        </div>
        <Action icon="edit" secondary onClick={() => notice(c.namesEdit)}>
          {c.namesEdit}
        </Action>
      </section>
      <section className="names-panel names-hero names-ideas">
        <div className="names-eyebrow names-new">
          {!live && <GlyphIcon name="spark" size={14} />} {c.namesNew}
        </div>
        <h2>{c.namesStarIdeas}</h2>
        <p>
          {live
            ? feed?.sounds
              ? c.namesLiveCustom
              : c.comingSoon
            : c.namesStarIdeasBody}
        </p>
        <LotusPot />
        <ScriptCards
          values={live ? liveSounds(live) : gallery!.sample.sound}
          unavailable={c.comingSoon}
        />
        <a className="button names-action" href={resultsHref}>
          <GlyphIcon name="baby" size={17} />
          {c.namesFind}
        </a>
      </section>
      <div className="names-panel">
        <Row
          icon="heart"
          tone="rose"
          title={c.namesShortlist}
          detail={live ? c.comingSoon : c.namesLastSaved}
          href={shortlistHref}
        />
        <Consent c={c} />
      </div>
    </>
  );
}
