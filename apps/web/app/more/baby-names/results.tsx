import type { ReactNode } from 'react';
import { GlyphIcon, SegmentedControl } from '@bhava360/ui';
import { Action, FilterChip, Mandala, Pill, ScriptCards } from './chrome';
import {
  compareNames,
  format,
  names,
  numbers,
  origins,
  padas,
  sample,
  shortlist,
  styles,
  type Copy,
  type Entry,
  type Name,
} from './sample';

export type Scope = 'exact' | 'all' | 'filtered';
type Notice = (title: string) => void;

const exact = names.filter(({ pada }) => pada === sample.pada.n);
const filtered = exact.filter(
  ({ en, origin }) => origin !== 'namesOther' && en.length < 8,
);
export const resultsFor = { exact, all: names, filtered };
const saved = new Set<Name>(shortlist.map((entry) => entry.en));

function padaLabel(c: Copy, n: (typeof padas)[number]['n']) {
  return format(c.namesPada, { n }) + ' · ' + padas[n - 1].sound;
}

export function Fit({
  c,
  label,
}: {
  c: Copy;
  label: 'dsHarmonious' | 'dsNeutral' | 'dsDifferent';
}) {
  return <Pill tone={label}>{c[label]}</Pill>;
}

export function Tags({
  c,
  entry,
  showPada,
}: {
  c: Copy;
  entry: Entry;
  showPada?: boolean;
}) {
  return (
    <>
      <Pill tone={entry.style}>{c[entry.style]}</Pill>
      <Pill>{c[entry.origin]}</Pill>
      {showPada && <Pill>{padaLabel(c, entry.pada)}</Pill>}
    </>
  );
}

function Save({ c, entry, notice }: { c: Copy; entry: Entry; notice: Notice }) {
  const label = saved.has(entry.en)
    ? c.namesSaved + ' · ' + entry.en
    : format(c.namesSave, { name: entry.en });
  return (
    <button
      className="names-heart"
      type="button"
      aria-label={label}
      aria-pressed={saved.has(entry.en)}
      onClick={() => notice(label)}
    >
      <GlyphIcon name="heart" size={23} />
    </button>
  );
}

function NameRow({
  c,
  entry,
  showPada,
  fit,
  picked,
  pick,
  openName,
  notice,
}: {
  c: Copy;
  entry: Entry;
  showPada: boolean;
  fit?: 'dsHarmonious' | 'dsNeutral' | 'dsDifferent';
  picked?: boolean;
  pick?: () => void;
  openName: (name: Name) => void;
  notice: Notice;
}) {
  return (
    <li className="names-name-row" data-picked={picked}>
      {pick && (
        <button
          className="names-pick"
          type="button"
          aria-label={format(c.namesPick, { name: entry.en })}
          aria-pressed={picked}
          onClick={pick}
        >
          <span>{picked && <GlyphIcon name="check2" size={19} />}</span>
        </button>
      )}
      <button
        className="names-name-content"
        type="button"
        onClick={() => openName(entry.en)}
      >
        <span className="names-name-title">
          <strong className="display" lang="en">
            {entry.en}
          </strong>
          <span lang="kn">{entry.kn}</span>
          <span lang="hi">{entry.hi}</span>
        </span>
        <span className="names-meaning">{c[entry.meaning]}</span>
        <span className="names-pills">
          <Tags c={c} entry={entry} showPada={showPada} />
          {fit && <Fit c={c} label={fit} />}
        </span>
      </button>
      <Save c={c} entry={entry} notice={notice} />
    </li>
  );
}

export function Results({
  c,
  scope,
  setScope,
  openFilters,
  openShortlist,
  openName,
  notice,
}: {
  c: Copy;
  scope: Scope;
  setScope: (scope: Scope) => void;
  openFilters: () => void;
  openShortlist: () => void;
  openName: (name: Name) => void;
  notice: Notice;
}) {
  const entries = resultsFor[scope];
  return (
    <>
      <section className="names-panel names-hero names-sound">
        <Mandala />
        <div className="names-eyebrow">{c.namesStarting}</div>
        <h2>{c.namesResultStar}</h2>
        <ScriptCards values={sample.sound} />
        <p>{c.namesCustom}</p>
        <div className="names-other-sounds">
          <p>{c.namesOtherSounds}</p>
          <div className="names-chip-list">
            {padas
              .filter(({ n }) => n !== sample.pada.n)
              .map(({ n, sound, kn }) => (
                <FilterChip key={n} onClick={() => notice(padaLabel(c, n))}>
                  <span lang="en">{sound}</span> <span lang="kn">{kn}</span>
                </FilterChip>
              ))}
          </div>
        </div>
      </section>
      <section className="names-results" aria-label={c.namesScope}>
        <SegmentedControl
          label={c.namesScope}
          value={scope === 'all' ? 'all' : 'exact'}
          onChange={setScope}
          options={[
            { key: 'exact', label: c.namesExact },
            { key: 'all', label: c.namesAllPadas },
          ]}
        />
        <div className="names-chip-list names-results-filters">
          <FilterChip onClick={openFilters}>
            <GlyphIcon name="filter" size={17} /> {c.namesFilters}
          </FilterChip>
          {[...styles, ...origins].map((key) => (
            <FilterChip
              key={key}
              onClick={() => notice(c[key])}
              count={
                entries.filter(
                  (entry) => entry.style === key || entry.origin === key,
                ).length
              }
            >
              {c[key]}
            </FilterChip>
          ))}
        </div>
        <div className="names-meta">
          <strong role="status">
            {format(c.namesResultCount, { n: entries.length })}
          </strong>
          <span>{c.namesSort}</span>
        </div>
        <ul className="names-panel names-name-list">
          {entries.map((entry) => (
            <NameRow
              key={entry.en}
              c={c}
              entry={entry}
              showPada={scope === 'all'}
              openName={openName}
              notice={notice}
            />
          ))}
        </ul>
        <p className="names-hint">
          {c.namesReview} · {c.namesNumbersNote}
        </p>
      </section>
      <aside className="names-panel names-dock">
        <span className="names-row-icon" data-tone="rose">
          <GlyphIcon name="heart" size={22} />
        </span>
        <span className="names-row-copy">
          <strong>{c.namesInShortlist}</strong>
          <span>{c.namesCompareUpTo}</span>
        </span>
        <Action onClick={openShortlist}>{c.namesView}</Action>
      </aside>
    </>
  );
}

export function Shortlist({
  c,
  picked,
  pick,
  openName,
  notice,
  openShare,
  openCompare,
}: {
  c: Copy;
  picked: readonly Name[];
  pick: (name: Name) => void;
  openName: (name: Name) => void;
  notice: Notice;
  openShare: () => void;
  openCompare: () => void;
}) {
  return (
    <>
      <section className="names-shortlist" aria-label={c.namesShortlist}>
        <p className="names-intro">{c.namesPickThree}</p>
        <div className="names-meta">
          <strong role="status">
            {format(c.namesPicked, { n: picked.length })}
          </strong>
          <span>{c.namesStarAndSound}</span>
        </div>
        <ul className="names-panel names-name-list">
          {shortlist.map((entry) => (
            <NameRow
              key={entry.en}
              c={c}
              entry={entry}
              showPada={entry.pada !== sample.pada.n}
              fit={numbers[entry.en].fit}
              picked={picked.includes(entry.en)}
              pick={() => pick(entry.en)}
              openName={openName}
              notice={notice}
            />
          ))}
        </ul>
        <div className="names-actions">
          <Action icon="share" secondary onClick={openShare}>
            {c.namesShareFamily}
          </Action>
          <Action icon="cmp" onClick={openCompare}>
            {c.namesCompareThree}
          </Action>
        </div>
        <p className="names-hint">{c.namesShortlistNote}</p>
      </section>
    </>
  );
}

export function Compare({
  c,
  notice,
  openShare,
}: {
  c: Copy;
  notice: Notice;
  openShare: () => void;
}) {
  const facts: {
    key: string;
    label: string;
    cell: (entry: (typeof compareNames)[number]) => ReactNode;
  }[] = [
    {
      key: 'script',
      label: c.namesScript,
      cell: (e) => (
        <>
          <span lang="kn">{e.kn}</span>
          <br />
          <span lang="hi">{e.hi}</span>
        </>
      ),
    },
    { key: 'meaning', label: c.namesMeaning, cell: (e) => c[e.meaning] },
    {
      key: 'style',
      label: c.namesStyle,
      cell: (e) => <Pill tone={e.style}>{c[e.style]}</Pill>,
    },
    { key: 'origin', label: c.namesOrigin, cell: (e) => c[e.origin] },
    {
      key: 'sound',
      label: c.namesSound,
      cell: (e) =>
        padas[e.pada - 1].sound + ' · ' + format(c.namesPada, { n: e.pada }),
    },
    {
      key: 'length',
      label: c.namesLength,
      cell: (e) => format(c.namesLetters, { n: e.en.length }),
    },
    {
      key: 'numbers',
      label: c.namesTwoNumbers,
      cell: (entry) => {
        const n = numbers[entry.en];
        return n.chaldean + ' · ' + n.pythagorean;
      },
    },
    {
      key: 'fit',
      label: c.namesFitSeven,
      cell: (entry) => <Fit c={c} label={numbers[entry.en].fit} />,
    },
  ];
  return (
    <section className="names-comparison" aria-label={c.namesCompare}>
      <div className="names-panel">
        <table className="names-table">
          <thead>
            <tr>
              {compareNames.map((entry) => (
                <th key={entry.en} id={'names-col-' + entry.en} scope="col">
                  <strong className="display" lang="en">
                    {entry.en}
                  </strong>
                  <Save c={c} entry={entry} notice={notice} />
                </th>
              ))}
            </tr>
          </thead>
          {facts.map((fact) => (
            <tbody key={fact.key}>
              <tr>
                <th colSpan={3} id={'names-fact-' + fact.key} scope="rowgroup">
                  {fact.label}
                </th>
              </tr>
              <tr>
                {compareNames.map((entry) => (
                  <td
                    key={entry.en}
                    headers={
                      'names-col-' + entry.en + ' names-fact-' + fact.key
                    }
                  >
                    {fact.cell(entry)}
                  </td>
                ))}
              </tr>
            </tbody>
          ))}
        </table>
      </div>
      <p className="names-hint">{c.namesCompareNote}</p>
      <p className="names-hint">{c.namesReview}</p>
      <Action icon="share" onClick={openShare}>
        {c.namesShareFamily}
      </Action>
    </section>
  );
}
