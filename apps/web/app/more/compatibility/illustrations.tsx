import { CrescentMoon, GlyphIcon, Lotus, SunOrb } from '@bhava360/ui';

export function CompatibilitySky() {
  return (
    <>
      <svg className="compat-sky" aria-hidden="true" viewBox="0 0 390 160">
        <g fill="var(--spark)">
          <path d="M278 8q1 4 5 5-4 1-5 5-1-4-5-5 4-1 5-5ZM251 98q1 3.5 4.5 4.5-3.5 1-4.5 4.5-1-3.5-4.5-4.5 3.5-1 4.5-4.5ZM93 87q1 3 4 4-3 1-4 4-1-3-4-4 3-1 4-4Z" />
          <g opacity=".55">
            <circle cx="77" cy="60" r="1" /><circle cx="198" cy="54" r="1" />
            <circle cx="115" cy="143" r="1.5" /><circle cx="154" cy="150" r="1" />
            <circle cx="35" cy="150" r="1" />
          </g>
        </g>
      </svg>
      <div className="compat-orbit" aria-hidden="true">
        <svg className="compat-orbit-lines" viewBox="0 0 120 120">
          <ellipse cx="65" cy="56" rx="55" ry="16" transform="rotate(-20 65 56)"
            fill="none" stroke="var(--gold)" strokeWidth=".8" opacity=".65" />
          <circle cx="35" cy="13" r="2.5" fill="var(--pl2)" />
          <circle cx="111" cy="24" r="7" fill="var(--pl2)" />
          <path d="M105 23q7-3 13-1" fill="none" stroke="var(--pl1)" strokeWidth="2" />
        </svg>
        <SunOrb />
        <CrescentMoon />
        <Lotus />
      </div>
    </>
  );
}

export function PairRings() {
  return (
    <svg className="compat-rings" aria-hidden="true" width="32" height="24" viewBox="0 0 32 24"
      stroke="currentColor" strokeWidth="2" fill="none">
      <circle cx="10" cy="12" r="8" /><circle cx="22" cy="12" r="8" />
    </svg>
  );
}

export function AskOrb({ sample = false }: { sample?: boolean }) {
  return <span className="compat-ask-orb" aria-hidden="true"><GlyphIcon name={sample ? 'spark' : 'chat'} size={16} /></span>;
}

export function MarsIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="15" r="5" /><path d="m13 11 7-7m-5 0h5v5" />
    </svg>
  );
}

export function SendIcon() {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24"
      stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d="m4 11 16-7-5 16-4-6-7-3Zm7 3 9-10" />
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M10 7v10m4-10v10" />
    </svg>
  );
}
