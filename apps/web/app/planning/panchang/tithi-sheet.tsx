import { AIBadge, GlyphIcon } from '@bhava360/ui';
import { asha, formatTime, type Copy, type OpenSheet } from './sample';
import { Chips, Locked } from './sections';

export function TithiDetails({ c, open }: { c: Copy; open: OpenSheet }) {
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
              {formatTime(asha.tithiStart, c)}
            </strong>
            {c.panWeDate}
          </div>
          <div>
            <small className="pan-eyebrow">{c.panEnds}</small>
            <strong className="display">{formatTime(asha.tithiEnd, c)}</strong>
            {c.panThDate}
          </div>
        </div>
        <div className="pan-tithi-track" aria-hidden="true">
          <i />
        </div>
        <p>{c.panDuration}</p>
      </div>
      <section>
        <h3>{c.panMeaning}</h3>
        <p>{c.panMeaningText}</p>
      </section>
      <section>
        <h3>{c.panTraditionally}</h3>
        <Chips
          labels={[c.panFinishing, c.panTrips, c.panPractical, c.panCharity]}
        />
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
        <strong>{c.panForAsha}</strong> <AIBadge label={c.aiBadge} />{' '}
        {c.panForAshaText}
      </p>
      <div className="pan-tithi-actions">
        <button type="button" onClick={() => open(c.panRemind)}>
          <GlyphIcon name="bell" size={16} />
          {c.panRemind}
        </button>
        <button type="button" onClick={() => open(c.panAskTithi)}>
          {c.panAskTithi}
        </button>
      </div>
      <Locked c={c} />
    </div>
  );
}
