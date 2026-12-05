import { AIBadge, Button, GlyphIcon } from '@bhava360/ui';
import { pair } from './sample';
import { Band, Initial, LockedRow, type BandTone, type Copy } from './sections';

export function Gana({ c, onAction }: { c: Copy; onAction: (title: string) => void }) {
  return (
    <>
      <p className="compat-gana-label compat-eyebrow">{c.compatTemperament} · {c.compatGana}</p>
      <div className="compat-gana-content">
        <Band tone="care">{c.compatCare}</Band>
        <section>
          <h3>{c.compatLooksAt}</h3>
          <p>{c.compatGanaAbout}</p>
        </section>
        <section>
          <h3>{c.compatNatures}</h3>
          <div className="compat-natures">
            {pair.map((profile) => (
              <div key={profile.id}>
                <div className="compat-nature-label">
                  <Initial profile={profile} />
                  <span className="compat-eyebrow">{c[profile.name]}</span>
                </div>
                <strong>{c[profile.nature]}</strong>
                <span>{c[profile.star]}</span>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h3>{c.compatMeaning} <AIBadge label={c.aiBadge} /></h3>
          <p>{c.compatGanaMeaning}</p>
        </section>
        <section>
          <h3>{c.compatSoftens}</h3>
          <p>{c.compatGanaSoftens}</p>
          <div className="compat-chips">
            <Band tone="good">{c.compatFriendship}</Band>
            <Band tone="natural">{c.compatFamilyGrowth}</Band>
          </div>
        </section>
        <section>
          <h3>{c.compatTry}</h3>
          <div className="compat-chips">
            <Band tone="calm">{c.compatPauseWord}</Band>
            <Band tone="calm">{c.compatTakeTurns}</Band>
            <Band tone="calm">{c.compatNameNeed}</Band>
          </div>
        </section>
        <div className="compat-gana-actions">
          <Button className="compat-button compat-primary" onClick={() => onAction(c.compatAskThis)}>
            <GlyphIcon name="spark" size={16} />
            {c.compatAskThis}
          </Button>
          <Button className="compat-button" onClick={() => onAction(c.compatSaveNotes)}>
            {c.compatSaveNotes}
          </Button>
        </div>
        <LockedRow title={c.compatRawGana} label={c.meAdminOnly} />
      </div>
    </>
  );
}

export function BandDetail({ band, summary }: {
  band?: { label: string; tone: BandTone };
  summary?: string;
}) {
  return (
    <div className="compat-gana-content">
      {band && <Band tone={band.tone}>{band.label}</Band>}
      {summary && <p>{summary}</p>}
    </div>
  );
}
