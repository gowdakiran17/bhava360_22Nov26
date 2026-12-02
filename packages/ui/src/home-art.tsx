import { useId } from 'react';
import { SunOrb, Lotus, CrescentMoon } from './art';

function Swan() {
  return (
    <g fill="var(--paper)" stroke="var(--ink-ill)" strokeWidth=".85">
      <path d="M5 22q2-2 2-4c1 2 4 3 6 2 3-2-1-5-1-7 0-2 2-3 4-2l1 2-2 .4c-2-1-2 1-1 3 5 6 0 11-6 10-3-.5-5-2-5-4z" />
      <path d="M6 22q3 3 7 0" fill="none" />
      <path d="m16 12 3 1-3 1" fill="var(--gold2)" />
      <circle cx="15" cy="12" r=".55" fill="var(--ink-ill)" stroke="none" />
    </g>
  );
}
export function AreaMedallion({ kind }: { kind: 'work' | 'money' | 'love' }) {
  return (
    <svg
      aria-hidden="true"
      width="30"
      height="30"
      viewBox="0 0 36 36"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="18"
        cy="18"
        r="15"
        fill={
          kind === 'money'
            ? 'var(--glow1)'
            : kind === 'love'
              ? 'var(--lotus1)'
              : 'var(--glass)'
        }
        stroke="var(--chipline)"
      />
      {kind === 'work' && (
        <g stroke="var(--ink-ill)" strokeWidth=".85">
          <path
            d="M8 10q5-2 10 0 4-2 9-1v17q-5-1-9 1-5-2-10-1z"
            fill="var(--car2)"
          />
          <path
            d="M9 9q4-2 9 0 5-2 8-1v16q-4 0-8 2-5-2-9-1z"
            fill="var(--paper)"
          />
          <path
            d="M18 10v15m-7-12 5-.4m-5 4 5-.4m-5 4 3-.4"
            fill="none"
            stroke="var(--car2)"
          />
          <path d="m18 22 7-16 3 1-7 16-4 3z" fill="var(--gold2)" />
          <path d="m25 7 2 1m-9 14 3 1" fill="none" />
        </g>
      )}
      {kind === 'money' && (
        <g stroke="var(--orbline)" strokeWidth="1">
          <path
            d="M15 14q-4-3-5-6 5 1 8 4 3-4 8-4-2 4-6 6"
            fill="var(--leaf)"
          />
          <path d="M14 11q0-5 4-7 4 2 4 7l-4 3z" fill="var(--clay2)" />
          <path
            d="M13 15h10l-2 3c8 5 4 12-3 12s-11-7-3-12z"
            fill="var(--orb2)"
          />
          <path d="M13 16h10m-12 6q7 3 14 0" fill="none" />
          <circle cx="18" cy="25" r="2" fill="var(--paper)" />
        </g>
      )}
      {kind === 'love' && (
        <>
          <Swan />
          <g transform="translate(36) scale(-1 1)">
            <Swan />
          </g>
          <path d="M16 8q-3-3 0-3l2 1 2-1q3 0 0 3l-2 2z" fill="var(--gold2)" />
          <path d="M7 28q10 3 22-1" fill="none" stroke="var(--car2)" />
        </>
      )}
    </svg>
  );
}
function Glint({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${r})`}
      d="M0-1Q.2-.2 1 0 .2.2 0 1-.2.2-1 0-.2-.2 0-1"
      fill="var(--spark)"
    />
  );
}
export function HomeSky() {
  return (
    <svg className="home-sky" aria-hidden="true" viewBox="0 0 150 94">
      <Glint x={10} y={58} r={5} />
      <Glint x={135} y={13} r={3} />
      <g transform="translate(103 53) rotate(-17)">
        <ellipse
          rx="58"
          ry="17"
          fill="none"
          stroke="var(--gold2)"
          strokeWidth=".8"
        />
      </g>
      <svg x="42" y="-5" width="124" height="118">
        <SunOrb />
      </svg>
      <circle cx="70" cy="19" r="3" fill="var(--car2)" />
      <circle cx="148" cy="28" r="6" fill="var(--pl1)" />
      <svg x="128" y="62" width="27" height="29">
        <CrescentMoon />
      </svg>
      <svg x="84" y="74" width="49" height="44">
        <Lotus />
      </svg>
    </svg>
  );
}
export function LifeLandscape() {
  const glow = useId();
  return (
    <svg className="life-art" aria-hidden="true" viewBox="0 0 90 78">
      <defs>
        <radialGradient id={glow}>
          <stop stopColor="var(--glow2)" stopOpacity=".8" />
          <stop offset="1" stopColor="var(--glow2)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="59" cy="28" r="31" fill={`url(#${glow})`} />
      <Glint x={15} y={18} r={3} />
      <Glint x={32} y={9} r={1.7} />
      <Glint x={81} y={11} r={2} />
      <svg x="42" y="12" width="35" height="35">
        <SunOrb />
      </svg>
      <path d="M0 57Q17 43 39 48t51-3v32H0" fill="var(--goodbg)" />
      <path d="M0 64q20-12 43-5t47-4v22H0" fill="var(--leaf)" />
      <path
        d="M15 78c7-10 30-10 26-17-5-9 25-6 17-16"
        fill="none"
        stroke="var(--paper)"
        strokeWidth="5"
      />
      <path
        d="M15 78c7-10 30-10 26-17-5-9 25-6 17-16"
        fill="none"
        stroke="var(--goldtext)"
        strokeWidth="1.3"
        strokeDasharray="2.5 2.5"
      />
      <svg x="68" y="58" width="20" height="20">
        <Lotus />
      </svg>
    </svg>
  );
}
export function AskMedallion() {
  return (
    <svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40">
      <circle
        cx="20"
        cy="20"
        r="18.5"
        fill="var(--lotus1)"
        stroke="var(--chipline)"
      />
      <path
        d="M7 10h25v17H18l-7 6v-6H7z"
        fill="var(--paper)"
        stroke="var(--ink-ill)"
        strokeLinejoin="round"
      />
      <path d="M9 12h21v12H16l-3 3v-3H9z" fill="var(--glow1)" />
      <Glint x={20} y={18} r={6} />
    </svg>
  );
}
export function PeriodMark() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" />
      <path d="M8 1.8a6.2 6.2 0 0 1 0 12.4z" fill="currentColor" />
    </svg>
  );
}
