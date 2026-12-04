import { useContext, useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, SegmentedControl, Toggle } from '@bhava360/ui';
import { Action, FilterChip, Note, Pill, ScriptCards } from './chrome';
import { Tags } from './results';
import type { LiveEntry, LiveNames } from './live';
import { format, languages, origins, styles, type Copy } from './copy';
import { GalleryData } from './gallery-data';
import type { DetailName } from './sample';

type Notice = (title: string) => void;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="names-filter-group">
      <h3 className="names-eyebrow">{title}</h3>
      <div>{children}</div>
    </section>
  );
}

export function Filters({
  c,
  notice,
  apply,
  clear,
}: {
  c: Copy;
  notice: Notice;
  apply: () => void;
  clear: () => void;
}) {
  const { names, padas, sample } = useContext(GalleryData)!;
  return (
    <div className="names-filters">
      <Group title={c.namesStarting}>
        <div className="names-chip-list names-filter-sounds">
          {padas.map(({ n, sound }) => {
            const label = sound + ' · ' + format(c.namesPada, { n });
            return (
              <FilterChip
                key={n}
                selected={n === sample.pada.n}
                count={names.filter((name) => name.pada === n).length}
                onClick={() => notice(label)}
              >
                {label}
              </FilterChip>
            );
          })}
        </div>
      </Group>
      <Group title={c.namesStyle}>
        <div className="names-chip-list">
          {styles.map((key) => (
            <FilterChip
              key={key}
              selected
              count={names.filter((name) => name.style === key).length}
              onClick={() => notice(c[key])}
            >
              {c[key]}
            </FilterChip>
          ))}
        </div>
      </Group>
      <Group title={c.namesOrigin}>
        <div className="names-chip-list">
          {origins.map((key) => (
            <FilterChip
              key={key}
              selected={key !== 'namesOther'}
              count={names.filter((name) => name.origin === key).length}
              onClick={() => notice(c[key])}
            >
              {c[key]}
            </FilterChip>
          ))}
        </div>
      </Group>
      <Group title={c.namesLength}>
        <div className="names-chip-list">
          {(
            [
              ['namesShort', names.filter(({ en }) => en.length <= 5).length],
              [
                'namesMedium',
                names.filter(({ en }) => en.length >= 6 && en.length <= 7)
                  .length,
              ],
              ['namesLong', names.filter(({ en }) => en.length >= 8).length],
            ] as const
          ).map(([key, count]) => (
            <FilterChip
              key={key}
              selected={key !== 'namesLong'}
              count={count}
              onClick={() => notice(c[key])}
            >
              {c[key]}
            </FilterChip>
          ))}
        </div>
      </Group>
      <Group title={c.namesFit}>
        <SegmentedControl
          label={c.namesFit}
          value="all"
          onChange={() => notice(c.namesHarmoniousFirst)}
          options={[
            { key: 'all', label: c.namesShowAll },
            { key: 'harmonious', label: c.namesHarmoniousFirst },
          ]}
        />
        <p className="names-hint">{c.namesNumbersNote}</p>
      </Group>
      <div className="names-actions">
        <Action secondary onClick={clear}>
          {c.namesClear}
        </Action>
        <Action onClick={apply}>{c.namesShowTen}</Action>
      </div>
    </div>
  );
}

export function Detail({
  c,
  name,
  notice,
  compare,
}: {
  c: Copy;
  name: DetailName;
  notice: Notice;
  compare: () => void;
}) {
  const { details, sample } = useContext(GalleryData)!;
  const detail = details[name];
  return (
    <div className="names-detail">
      <ScriptCards values={detail.entry} compact />
      <div className="names-pronunciation">
        <button
          type="button"
          className="names-icon-button"
          aria-label={c.namesSay + ' ' + detail.pronunciation}
          onClick={() => notice(c.namesSay)}
        >
          <GlyphIcon name="speak" size={21} />
        </button>
        <span>
          {c.namesSay} <strong lang="en">{detail.pronunciation}</strong>
        </span>
      </div>
      <div className="names-pills names-detail-tags">
        <Tags c={c} entry={detail.entry} />
      </div>
      <section className="names-detail-card">
        <div className="names-heading">
          <h3 className="names-eyebrow">{c.namesMeaning}</h3>
          <Pill tone="draft">{c.namesReview}</Pill>
        </div>
        {(['en', 'kn', 'hi'] as const).map((locale) => (
          <p key={locale} lang={locale}>
            {catalogue(locale)[detail.entry.meaning]}
          </p>
        ))}
      </section>
      <section className="names-detail-card">
        <h3 className="names-eyebrow">{c.namesSound}</h3>
        <p>
          {format(c.namesBegins, { sound: sample.sound.en, n: sample.pada.n })}
        </p>
      </section>
      <section className="names-detail-card">
        <h3 className="names-eyebrow">{c.namesNameNumbers}</h3>
        <dl className="names-numbers">
          {(
            [
              [c.namesChaldean, detail.numbers.chaldean],
              [c.namesPythagorean, detail.numbers.pythagorean],
              [c.namesBirthNumber, sample.birthNumber],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className="display">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="names-fit-card" data-tone={detail.numbers.fit}>
          <strong>{c.namesWithSeven}</strong>
          <h3 className="display">{c[detail.numbers.fit]}</h3>
          <p>{c[detail.fitText]}</p>
        </div>
        <button className="names-admin" type="button" aria-disabled="true">
          <GlyphIcon name="lockx" size={19} />
          <span>
            <strong>{c.namesHow}</strong>
            <small>{c.namesHowDescription}</small>
          </span>
          <Pill tone="accent">{c.chartAdmin}</Pill>
        </button>
      </section>
      <div className="names-actions">
        <Action icon="cmp" secondary onClick={compare}>
          {c.namesAddCompare}
        </Action>
        <Action icon="heart" onClick={() => notice(c.namesSaved)}>
          {c.namesSaved}
        </Action>
      </div>
    </div>
  );
}

export function LiveDetail({
  c,
  live,
  entry,
  notice,
}: {
  c: Copy;
  live: LiveNames;
  entry: LiveEntry;
  notice: Notice;
}) {
  const feed = live.feed;
  const sound = feed?.sounds?.[entry.pada - 1];
  return (
    <div className="names-detail">
      <ScriptCards
        values={{ en: entry.spelling, kn: null, hi: null }}
        unavailable={c.comingSoon}
        compact
      />
      <div className="names-pronunciation">
        <button
          type="button"
          className="names-icon-button"
          aria-label={c.namesSay}
          onClick={() => notice(c.namesSay)}
        >
          <GlyphIcon name="speak" size={21} />
        </button>
        <span>
          {c.namesSay} <strong>{c.comingSoon}</strong>
        </span>
      </div>
      <div className="names-pills names-detail-tags">
        <Pill>{c.comingSoon}</Pill>
        <Pill>{c.comingSoon}</Pill>
      </div>
      <section className="names-detail-card">
        <div className="names-heading">
          <h3 className="names-eyebrow">{c.namesMeaning}</h3>
          <Pill>{c.comingSoon}</Pill>
        </div>
        {(['en', 'kn', 'hi'] as const).map((locale) => (
          <p key={locale} lang={locale}>
            {entry.meanings[locale] ?? catalogue(locale).comingSoon}
          </p>
        ))}
      </section>
      <section className="names-detail-card">
        <h3 className="names-eyebrow">{c.namesSound}</h3>
        <p>
          {sound && feed
            ? format(c.namesLiveBegins, {
                sound,
                star: feed.star,
                pada: format(c.namesPada, { n: entry.pada }),
              })
            : c.comingSoon}
        </p>
      </section>
      <section className="names-detail-card">
        <h3 className="names-eyebrow">{c.namesNameNumbers}</h3>
        <dl className="names-numbers">
          {(
            [
              [c.namesChaldean, null],
              [c.namesPythagorean, entry.nameNumber],
              [c.namesBirthNumber, feed?.birthNumber],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className="display">{value ?? c.comingSoon}</dd>
            </div>
          ))}
        </dl>
        <div className="names-fit-card">
          <strong>{c.namesFit}</strong>
          <h3 className="display">{c.comingSoon}</h3>
          <p>{c.comingSoon}</p>
        </div>
        <button
          className="names-admin"
          type="button"
          onClick={() => notice(c.comingSoon)}
        >
          <GlyphIcon name="lockx" size={19} />
          <span>
            <strong>{c.comingSoon}</strong>
          </span>
          <Pill tone="accent">{c.chartAdmin}</Pill>
        </button>
      </section>
      <div className="names-actions">
        <Action icon="cmp" secondary onClick={() => notice(c.namesAddCompare)}>
          {c.namesAddCompare}
        </Action>
        <Action
          icon="heart"
          onClick={() => notice(format(c.namesSave, { name: entry.spelling }))}
        >
          {format(c.namesSave, { name: entry.spelling })}
        </Action>
      </div>
    </div>
  );
}

export function Share({
  c,
  locale,
  notice,
}: {
  c: Copy;
  locale: Locale;
  notice: Notice;
}) {
  const [language, setLanguage] = useState(locale);
  const [meanings, setMeanings] = useState(true);
  const [copied, setCopied] = useState(false);
  const preview = useContext(GalleryData)!.sharePreview(language, meanings);

  async function copy() {
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
    } catch {
      notice(c.namesCopy);
    }
  }

  return (
    <div className="names-share">
      <p>{c.namesShareIntro}</p>
      <section>
        <h3 className="names-eyebrow">{c.namesTextLanguage}</h3>
        <div
          className="names-segments"
          role="group"
          aria-label={c.namesTextLanguage}
        >
          {(['en', 'kn', 'hi'] as const).map((key) => (
            <button
              type="button"
              key={key}
              lang={key}
              aria-pressed={language === key}
              onClick={() => {
                setLanguage(key);
                setCopied(false);
              }}
            >
              {languages[key]}
            </button>
          ))}
        </div>
      </section>
      <p className="names-preview" lang={language}>
        {preview}
      </p>
      <div className="names-switch-row">
        <strong>{c.namesIncludeMeanings}</strong>
        <Toggle
          label={c.namesIncludeMeanings}
          checked={meanings}
          onChange={(value) => {
            setMeanings(value);
            setCopied(false);
          }}
        />
      </div>
      <div className="names-switch-row">
        <strong>{c.namesIncludeBirth}</strong>
        <Toggle
          label={c.namesIncludeBirth}
          checked={false}
          onChange={() => notice(c.namesIncludeBirth)}
        />
      </div>
      <div className="names-actions">
        <Action icon="copy" secondary onClick={copy}>
          {c.namesCopy}
        </Action>
        <Action icon="share" onClick={() => notice(c.namesSend)}>
          {c.namesSend}
        </Action>
      </div>
      {copied && <p role="status">{c.namesCopied}</p>}
      <Note icon="shield">{c.namesSharePrivacy}</Note>
    </div>
  );
}
