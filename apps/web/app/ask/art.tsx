import { useId } from 'react';
import { AreaMedallion, Diya } from '@bhava360/ui';

export function AskOrb({ mandala = false, thinking = false }: { mandala?: boolean; thinking?: boolean }) {
  const clip = useId();
  return (
    <span className="ask-orb" data-thinking={thinking || undefined} aria-hidden="true">
      {mandala && (
        <svg className="ask-mandala" viewBox="0 0 126 126" fill="none" stroke="var(--orbline)">
          <circle cx="63" cy="63" r="62" />
          <circle cx="63" cy="63" r="50.5" />
          {Array.from({ length: 12 }, (_, index) => (
            <g key={index} transform={`rotate(${index * 30} 63 63)`}>
              <ellipse cx="63" cy="42" rx="8.5" ry="39" />
              <circle cx="63" cy="5" r="1.5" fill="var(--orbline)" stroke="none" />
              <circle cx="78" cy="7" r="1.5" fill="var(--orbline)" stroke="none" />
            </g>
          ))}
        </svg>
      )}
      <span className="ask-orb-disc">
        <svg viewBox="0 0 100 100" focusable="false">
          <defs>
            <clipPath id={clip}><circle cx="50" cy="50" r="50" /></clipPath>
          </defs>
          <g clipPath={`url(#${clip})`} fill="var(--orb1)" opacity=".24">
            {Array.from({ length: 29 }, (_, index) => (
              <path key={index} d="M50 50 47 -8h5z" transform={`rotate(${index * 360 / 29} 50 50)`} />
            ))}
          </g>
          <path d="M50 32Q52 48 68 50Q52 52 50 68Q48 52 32 50Q48 48 50 32Z" fill="var(--ask-orb-star)" />
        </svg>
      </span>
    </span>
  );
}

const questionArt = [
  <svg key="calendar" aria-hidden="true" width="28" height="28" viewBox="0 0 36 36">
    <circle cx="18" cy="18" r="15.5" fill="var(--ask-today)" stroke="var(--chipline)" />
    <g stroke="var(--ink-ill)" strokeLinecap="round" strokeWidth=".8">
      <rect x="8.5" y="10" width="19" height="17" rx="2" fill="var(--paper)" />
      <path d="M13 8v5m10-5v5M9 15h18" />
    </g>
    <path d="m14 19 1.4 2.2-1.4 2.2-1.4-2.2z" fill="var(--flame)" />
    <circle cx="22" cy="21" r="2.6" fill="none" stroke="var(--gold)" strokeWidth=".65" />
  </svg>,
  <svg key="work" aria-hidden="true" width="28" height="28" viewBox="0 0 36 36">
    <path d="m18 4 0 3m-5-2 1 2.5m-5 1 2.5 1.5m12-5-1 2.5m5 1-2.5 1.5" fill="none" stroke="var(--gold)" strokeLinecap="round" />
    <g stroke="var(--ink-ill)" strokeWidth=".8">
      <path d="M14.5 16v-2.5h7V16" fill="none" />
      <rect x="8.5" y="16" width="19" height="12" rx="2" fill="var(--case)" />
      <path d="M8.5 21h19" />
      <rect x="16" y="19.5" width="4" height="3.5" rx=".5" fill="var(--gold2)" />
    </g>
  </svg>,
  <AreaMedallion key="money" kind="money" />,
  <AreaMedallion key="love" kind="love" />,
];

export function QuestionArt({ index }: { index: number }) {
  return <span className="ask-tile-art">{questionArt[index]}</span>;
}

export function TodayArt() {
  return <span className="ask-tile-art"><span><Diya /></span></span>;
}

export function AnswerActionIcon({ name }: { name: 'useful' | 'not-useful' | 'calendar' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {name === 'calendar' ? (
        <>
          <rect x="4" y="5" width="16" height="15" rx="3" />
          <path d="M8 3v4m8-4v4M4 10h16m-11 5h6m-3-3v6" />
        </>
      ) : (
        <path transform={name === 'not-useful' ? 'translate(0 24) scale(1 -1)' : undefined}
          d="M7 20H4v-9h3m0 9h10a2 2 0 0 0 2-1.6l1.1-6A2 2 0 0 0 18 10h-5l.7-4a2 2 0 0 0-2-2L7 11z" />
      )}
    </svg>
  );
}
