import { usePlanningReminder } from '../reminders';
import { AIBadge, GlyphIcon } from '@bhava360/ui';
import type { Copy, Display, OpenSheet } from './display';
import { Chips, Locked } from './sections';

export function TithiDetails({ c, open, display, askHref }: { c: Copy; open: OpenSheet; display: Display; askHref?: string }) {
  const [reminder, toggle] = usePlanningReminder(display.profileId, 'tithi:' + display.date);
  const details = [
    [c.panKaranaOne, c.panVanija, c.panUntilVanija],
    [c.panKaranaTwo, c.panVishti, c.panUntilVishti],
    [c.panPaksha, c.panKrishna, c.panWaningMoon],
    [c.panNextTithi, c.panNextTithiName, c.panFromEkadashi],
  ];
  return (
    <div className="pan-tithi-body">
      <p className="pan-tithi-eyebrow pan-eyebrow" aria-hidden="true">
        {c.panTithi}
      </p>
      <div className="pan-tithi-time">
        <div>
          <div>
            <small className="pan-eyebrow">{c.panBegan}</small>
            <strong className="display">
              {display.tithiTimes[0]}
            </strong>
            {display.tithiDates[0]}
          </div>
          <div>
            <small className="pan-eyebrow">{c.panEnds}</small>
            <strong className="display">{display.tithiTimes[1]}</strong>
            {display.tithiDates[1]}
          </div>
        </div>
        <div className="pan-tithi-track" aria-hidden="true">
          <i style={display.tithiProgress ? { width: display.tithiProgress } : undefined} />
        </div>
        <p>{c.panDuration}</p>
      </div>
      <section>
        <h3>{c.panMeaning}</h3>
        <p>{c.panMeaningText}</p>
      </section>
      <section>
        <h3>{c.panTraditionally}</h3>
        {display.sample ? <Chips labels={[c.panFinishing, c.panTrips, c.panPractical, c.panCharity]} />
          : display.tithiGuidance?.length ? <Chips labels={display.tithiGuidance} /> : <p>{c.panNoData}</p>}
      </section>
      <section>
        <h3>{c.panKeep}</h3>
        <p>{c.panKeepText}</p>
      </section>
      <section>
        <h3>{c.panInside}</h3>
        <div className="pan-tithi-grid">
          {details.map(([label, name, hint]) => (
            <div key={label}>
              <small className="pan-eyebrow">{label}</small>
              <strong>{name}</strong>
              <p>{hint}</p>
            </div>
          ))}
        </div>
      </section>
      <p className="pan-tithi-note">
        <strong>{c.panForAsha}</strong> {display.sample && <AIBadge label={c.aiBadge} />}{' '}
        {c.panForAshaText}
      </p>
      <div className="pan-tithi-actions">
        <button type="button" aria-pressed={reminder} onClick={display.sample ? () => open(c.panRemind) : toggle}>
          <GlyphIcon name="bell" size={16} />
          {c.panRemind}
        </button>
        {display.sample
          ? <button type="button" onClick={() => open(c.panAskTithi)}>{c.panAskTithi}</button>
          : askHref && <a href={askHref}>{c.panAskTithi}</a>}
      </div>
      <Locked c={c} />
    </div>
  );
}
