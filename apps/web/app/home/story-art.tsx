import { useId, type CSSProperties } from 'react';
import type { catalogue } from '@bhava360/i18n';

export function SteadyMark() {
  return (
    <svg className="tonedot" viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
      <circle cx="7" cy="7" r="5.200" fill="none" stroke="currentColor" strokeWidth="1.600" />
      <path d="M7 1.800a5.200 5.200 0 0 1 0 10.400z" fill="currentColor" />
    </svg>
  );
}

export function ReminderIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14zM10 20.5a2 2 0 0 0 4 0" />
    </svg>
  );
}

export function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v6.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V12" />
    </svg>
  );
}

export function WhyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M9.5 17.5h5M10 20h4M12 3.5a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5v.5h5v-.5c0-.6.2-1.1.7-1.5A5.5 5.5 0 0 0 12 3.5z" />
    </svg>
  );
}

export function AreasStars() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <circle
        cx="76"
        cy="48"
        r="30"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth="1.600"
        strokeDasharray="3 4"
      />
      <circle cx="76" cy="18" r="9" fill="var(--t-work)" stroke="var(--ink-ill)" strokeWidth="2" />
      <circle cx="106" cy="48" r="9" fill="var(--t-money)" stroke="var(--ink-ill)" strokeWidth="2" />
      <circle cx="76" cy="78" r="9" fill="var(--t-family)" stroke="var(--ink-ill)" strokeWidth="2" />
      <circle cx="46" cy="48" r="9" fill="var(--t-health)" stroke="var(--ink-ill)" strokeWidth="2" />
      <circle cx="76" cy="48" r="7" fill="var(--flame)" stroke="var(--ink-ill)" strokeWidth="2" />
    </svg>
  );
}

export function TileCorner() {
  return (
    <svg className="deco" viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
      <circle
        cx="50"
        cy="30"
        r="26"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth="1.5"
        strokeDasharray="2 5"
      />
      <circle cx="50" cy="30" r="15" fill="none" stroke="var(--ink-ill)" strokeWidth="1.5" />
    </svg>
  );
}

export function WorkTileIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <rect x="3.5" y="7.5" width="17" height="12" rx="2.2" />
      <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17M11 12.5v2h2v-2" />
    </svg>
  );
}

export function MoneyTileIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="8.2" />
      <path d="M8.6 8.4h6.8M8.6 11h6.8M10.2 8.4c3.6 0 3.6 4.6 0 4.6H9l4.8 3.6" />
    </svg>
  );
}

export function FamilyTileIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="8.5" cy="8" r="2.6" />
      <circle cx="16.5" cy="9" r="2.1" />
      <path d="M3.5 19c.3-3.4 2.4-5.2 5-5.2s4.7 1.8 5 5.2M14.3 14.2c.7-.3 1.4-.4 2.2-.4 2 0 3.6 1.5 4 4.6" />
    </svg>
  );
}

export function SupportiveMark() {
  return (
    <svg className="tonedot" viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
      <circle cx="7" cy="7" r="3.2" fill="currentColor" />
      <path
        d="M7 .8v1.800M7 11.400v1.800M.8 7h1.800M11.400 7h1.800M2.600 2.600l1.200 1.200M10.200 10.200l1.200 1.200M2.600 11.400l1.200-1.200M10.200 3.800l1.200-1.200"
        stroke="currentColor"
        strokeWidth="1.200"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HealthTileIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M12 20c-4.5-2.9-7.5-5.6-7.5-9.1A4.1 4.1 0 0 1 12 8.7a4.1 4.1 0 0 1 7.5 2.2c0 3.5-3 6.2-7.5 9.1z" />
      <path d="M12 8.7V6.2M12 6.2c1-1.6 2.4-2 3.7-1.8" />
    </svg>
  );
}

export function CareMark() {
  return (
    <svg className="tonedot" viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
      <path
        d="M7 1.500 12.500 7 7 12.500 1.500 7z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.700"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ActionsStars() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <path
        d="M12 84h30V66h30V48h30V30h30"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M102 30V10M102 10l22 6-22 7z"
        fill="var(--flame)"
        stroke="var(--ink-ill)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="27" cy="76" r="3" fill="var(--ink-ill)" />
      <circle cx="57" cy="58" r="3" fill="var(--ink-ill)" />
      <circle cx="87" cy="40" r="3" fill="var(--ink-ill)" />
    </svg>
  );
}

export function TimesStars() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <path
        d="M14 78A60 60 0 0 1 136 78"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth="2"
        strokeDasharray="3 5"
      />
      <path d="M6 78h138" stroke="var(--ink-ill)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="46" cy="42" r="12" fill="var(--orb2)" stroke="var(--ink-ill)" strokeWidth="2" />
      <path
        d="M110 28a8 8 0 1 0 8 10a6.500 6.500 0 0 1-8-10z"
        fill="var(--moon1)"
        stroke="var(--ink-ill)"
        strokeWidth="1.8"
      />
      <circle cx="76" cy="26" r="1.800" fill="var(--ink-ill)" />
      <circle cx="96" cy="46" r="1.500" fill="var(--ink-ill)" />
    </svg>
  );
}

export function HoraIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </svg>
  );
}

export function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="30"
      height="30"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.6',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </svg>
  );
}

export function SmallSun() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function PracticesStars() {
  return (
    <svg
      className="nostar"
      viewBox="0 0 358 120"
      width="100%"
      height="100%"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <circle cx="166.1" cy="45.8" r="0.61" fill="var(--home-story-star-pale)" opacity="0.93" />
      <circle cx="6.3" cy="60.3" r="1.22" fill="var(--home-story-star-pale)" opacity="0.49" />
      <circle cx="198.0" cy="73.1" r="0.53" fill="var(--home-story-star-pale)" opacity="0.66" />
      <circle cx="250.2" cy="54.6" r="1.08" fill="var(--home-story-star-pale)" opacity="0.54" />
      <circle cx="87.3" cy="16.4" r="0.91" fill="var(--home-story-star-pale)" opacity="0.96" />
      <circle cx="210.6" cy="90.7" r="0.81" fill="var(--home-story-star-pale)" opacity="0.86" />
      <circle cx="39.6" cy="36.6" r="1.04" fill="var(--home-story-star-pale)" opacity="0.85" />
      <circle cx="151.6" cy="13.8" r="0.71" fill="var(--home-story-star-pale)" opacity="0.57" />
      <circle cx="102.4" cy="94.7" r="0.66" fill="var(--home-story-star-pale)" opacity="0.94" />
      <circle cx="311.8" cy="10.1" r="0.80" fill="var(--home-story-star-pale)" opacity="0.72" />
      <circle cx="12.2" cy="51.6" r="1.23" fill="var(--home-story-star-pale)" opacity="0.51" />
      <circle cx="212.9" cy="17.6" r="0.96" fill="var(--home-story-star-pale)" opacity="0.94" />
      <circle cx="75.1" cy="4.9" r="0.57" fill="var(--home-story-star-pale)" opacity="0.75" />
      <circle cx="10.1" cy="13.5" r="0.90" fill="var(--home-story-star-pale)" opacity="0.96" />
      <circle cx="151.0" cy="48.6" r="1.01" fill="var(--home-story-star-pale)" opacity="0.50" />
      <circle cx="206.9" cy="23.3" r="0.99" fill="var(--home-story-star-pale)" opacity="0.98" />
      <circle cx="23.0" cy="66.2" r="0.99" fill="var(--home-story-star-pale)" opacity="0.53" />
      <circle cx="97.9" cy="115.4" r="1.30" fill="var(--home-story-star-pale)" opacity="0.52" />
    </svg>
  );
}

export function PracticesStrip() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <circle cx="16" cy="14" r="1.6" fill="var(--home-story-star-pale)" />
      <circle cx="30" cy="40" r="1.6" fill="var(--home-story-star-pale)" />
      <circle cx="140" cy="20" r="1.6" fill="var(--home-story-star-pale)" />
      <circle cx="120" cy="12" r="1.6" fill="var(--home-story-star-pale)" />
      <circle cx="58" cy="10" r="1.6" fill="var(--home-story-star-pale)" />
      <circle cx="82" cy="40" r="22" fill="var(--home-story-art-tone-23)" opacity=".3" />
      <path d="M82 24c-9 8-10 18 0 26 10-8 9-18 0-26z" fill="var(--home-story-art-tone-23)" stroke="var(--home-story-art-tone-24)" strokeWidth="2" />
      <path
        d="M52 58h60c0 14-14 22-30 22s-30-8-30-22z"
        fill="var(--home-story-art-tone-25)"
        stroke="var(--home-story-art-tone-26)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <g fill="var(--home-story-star)" stroke="var(--home-story-art-tone-24)" strokeWidth="1.6">
        <circle cx="30" cy="80" r="7" />
        <circle cx="44" cy="86" r="6" />
        <circle cx="120" cy="82" r="7" />
        <circle cx="134" cy="74" r="6" />
      </g>
    </svg>
  );
}

export function DeityIcon() {
  return (
    <svg
      className="nostar"
      viewBox="0 0 326 700"
      width="100%"
      height="100%"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <circle cx="7.9" cy="81.8" r="0.81" fill="var(--home-story-star-pale)" opacity="0.83" />
      <circle cx="48.1" cy="81.8" r="0.69" fill="var(--home-story-star-pale)" opacity="0.87" />
      <circle cx="50.9" cy="516.5" r="1.03" fill="var(--home-story-star-pale)" opacity="0.53" />
      <circle cx="174.3" cy="313.8" r="0.83" fill="var(--home-story-star-pale)" opacity="1.00" />
      <circle cx="33.6" cy="18.1" r="1.25" fill="var(--home-story-star-pale)" opacity="0.67" />
      <circle cx="67.1" cy="232.6" r="0.79" fill="var(--home-story-star-pale)" opacity="0.98" />
      <circle cx="70.9" cy="154.1" r="0.97" fill="var(--home-story-star-pale)" opacity="0.75" />
      <circle cx="307.3" cy="584.4" r="0.78" fill="var(--home-story-star-pale)" opacity="0.56" />
      <circle cx="270.0" cy="688.4" r="0.52" fill="var(--home-story-star-pale)" opacity="0.85" />
      <circle cx="280.1" cy="454.6" r="0.67" fill="var(--home-story-star-pale)" opacity="0.89" />
      <circle cx="236.1" cy="138.1" r="1.01" fill="var(--home-story-star-pale)" opacity="0.57" />
      <circle cx="17.2" cy="236.5" r="0.77" fill="var(--home-story-star-pale)" opacity="0.67" />
      <circle cx="209.7" cy="582.6" r="1.27" fill="var(--home-story-star-pale)" opacity="0.99" />
      <circle cx="319.9" cy="550.6" r="0.75" fill="var(--home-story-star-pale)" opacity="0.55" />
      <circle cx="202.4" cy="381.7" r="1.04" fill="var(--home-story-star-pale)" opacity="0.50" />
      <circle cx="65.3" cy="641.3" r="0.98" fill="var(--home-story-star-pale)" opacity="0.83" />
      <circle cx="34.4" cy="280.2" r="1.23" fill="var(--home-story-star-pale)" opacity="0.81" />
      <circle cx="319.3" cy="140.3" r="0.86" fill="var(--home-story-star-pale)" opacity="0.89" />
      <circle cx="145.4" cy="549.9" r="0.95" fill="var(--home-story-star-pale)" opacity="0.51" />
      <circle cx="35.4" cy="684.2" r="0.60" fill="var(--home-story-star-pale)" opacity="0.56" />
      <circle cx="110.6" cy="497.7" r="1.18" fill="var(--home-story-star-pale)" opacity="0.71" />
      <circle cx="162.4" cy="549.6" r="0.72" fill="var(--home-story-star-pale)" opacity="0.65" />
      <circle cx="198.8" cy="444.3" r="0.53" fill="var(--home-story-star-pale)" opacity="0.51" />
      <circle cx="47.9" cy="505.8" r="1.05" fill="var(--home-story-star-pale)" opacity="0.99" />
      <circle cx="248.1" cy="180.3" r="1.11" fill="var(--home-story-star-pale)" opacity="0.99" />
      <circle cx="114.9" cy="11.7" r="0.80" fill="var(--home-story-star-pale)" opacity="0.61" />
    </svg>
  );
}

export function MantraIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M12 4.5c-3 3-4.5 5-4.5 7.7a4.5 4.5 0 0 0 9 0C16.5 9.500 15 7.500 12 4.5zM12 8.5v8M9.5 20h5" />
    </svg>
  );
}

export function KindIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="5" r="1.7" />
      <circle cx="6.7" cy="8" r="1.7" />
      <circle cx="17.3" cy="8" r="1.7" />
      <circle cx="5.2" cy="14" r="1.7" />
      <circle cx="18.8" cy="14" r="1.7" />
      <circle cx="8.5" cy="19" r="1.7" />
      <circle cx="15.5" cy="19" r="1.7" />
    </svg>
  );
}

export function FoodIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M4 14.5c2.5-.5 4.200.2 6 1.700l2.500 1.800 5.500-3.700M10 16l3.500-2.600c.8-.6 1.800-.1 1.700.9-.1.600-.5 1-1 1.300M4.500 11.500 8 9l3 1.600M20 10.500 16 8.500l-3 1.800" />
    </svg>
  );
}

export function PracticeLampIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M3.500 11.500h17a8.500 6.500 0 0 1-17 0zM8 8.500c0-1 1-1.500 1-2.500M12 8.500c0-1 1-1.500 1-2.500M16 8.500c0-1 1-1.500 1-2.500M9 19.500h6" />
    </svg>
  );
}

export function PracticeWhyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M4 13.500h16c0 3.300-3.500 5.500-8 5.500s-8-2.200-8-5.500zM12 12.500c-2-1.800-2-4 0-6.500 2 2.500 2 4.700 0 6.500z" />
    </svg>
  );
}

export function AskStars() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <path
        d="M40 22h64a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H66l-12 10v-10H40a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z"
        fill="var(--card)"
        stroke="var(--ink-ill)"
        strokeWidth="2.200"
      />
      <path d="M60 40h38M60 49h24" stroke="var(--ink-ill)" strokeWidth="2.400" strokeLinecap="round" />
      <path
        d="M122 12l2.800 6 6.200 2.800-6.200 2.800-2.800 6-2.800-6-6.200-2.800 6.200-2.800z"
        fill="var(--flame)"
        stroke="var(--ink-ill)"
        strokeWidth="1.600"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WeekStars() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <rect
        x="30"
        y="20"
        width="92"
        height="62"
        rx="9"
        fill="var(--card)"
        stroke="var(--ink-ill)"
        strokeWidth="2.200"
      />
      <path
        d="M30 38h92M54 12v14M98 12v14"
        stroke="var(--ink-ill)"
        strokeWidth="2.400"
        strokeLinecap="round"
      />
      <g fill="var(--ink-ill)">
        <circle cx="40" cy="58" r="3" />
        <circle cx="52" cy="58" r="3" />
        <circle cx="64" cy="58" r="3" />
        <circle cx="76" cy="58" r="3" />
        <circle cx="88" cy="58" r="3" />
        <circle cx="100" cy="58" r="3" />
        <circle cx="112" cy="58" r="3" />
      </g>
      <circle cx="76" cy="58" r="6" fill="var(--plum)" />
    </svg>
  );
}

export function SmallSupportiveMark() {
  return (
    <svg className="tonedot" viewBox="0 0 14 14" width="18" height="18" aria-hidden="true">
      <circle cx="7" cy="7" r="5.200" fill="none" stroke="currentColor" strokeWidth="1.600" />
      <path d="M7 1.800a5.200 5.200 0 0 1 0 10.400z" fill="currentColor" />
    </svg>
  );
}

export function SmallSteadyMark() {
  return (
    <svg className="tonedot" viewBox="0 0 14 14" width="18" height="18" aria-hidden="true">
      <path
        d="M7 1.500 12.500 7 7 12.500 1.500 7z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.700"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SmallCareMark() {
  return (
    <svg className="tonedot" viewBox="0 0 14 14" width="18" height="18" aria-hidden="true">
      <circle cx="7" cy="7" r="3.2" fill="currentColor" />
      <path
        d="M7 .8v1.800M7 11.400v1.800M.8 7h1.800M11.400 7h1.800M2.600 2.600l1.200 1.200M10.200 10.200l1.200 1.200M2.600 11.400l1.200-1.200M10.200 3.800l1.200-1.200"
        stroke="currentColor"
        strokeWidth="1.200"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SeasonStars() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <ellipse
        cx="80"
        cy="52"
        rx="62"
        ry="30"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth="1.600"
        strokeDasharray="3 4"
      />
      <ellipse cx="80" cy="52" rx="38" ry="18" fill="none" stroke="var(--ink-ill)" strokeWidth="1.600" />
      <circle cx="80" cy="52" r="7" fill="var(--flame)" stroke="var(--ink-ill)" strokeWidth="2" />
      <circle cx="44" cy="62" r="9" fill="var(--clay)" stroke="var(--ink-ill)" strokeWidth="2" />
      <path d="M36 61h16M37 65h14" stroke="var(--ink-ill)" strokeWidth="1.200" />
      <circle cx="132" cy="48" r="6" fill="var(--lotus2)" stroke="var(--ink-ill)" strokeWidth="2" />
      <ellipse
        cx="132"
        cy="48"
        rx="10"
        ry="3"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth="1.600"
        transform="rotate(-20 132 48)"
      />
    </svg>
  );
}

export function JupiterArt() {
  return (
    <svg viewBox="0 0 78 78" width="78" height="78" aria-hidden="true">
      <circle cx="39" cy="39" r="36" fill="none" stroke="var(--chipline)" strokeDasharray="2 4" />
      <circle cx="39" cy="39" r="22" fill="var(--clay2)" stroke="var(--ink-ill)" strokeWidth="2" />
      <path d="M19 32h40M17 40h44M20 48h38" stroke="var(--clay)" strokeWidth="3.200" strokeLinecap="round" />
      <circle cx="65" cy="22" r="4" fill="var(--flame)" stroke="var(--ink-ill)" strokeWidth="1.600" />
    </svg>
  );
}

export function SaturnArt() {
  return (
    <svg viewBox="0 0 78 78" width="78" height="78" aria-hidden="true">
      <circle cx="39" cy="39" r="36" fill="none" stroke="var(--chipline)" strokeDasharray="2 4" />
      <circle cx="39" cy="39" r="15" fill="var(--lotus3)" stroke="var(--ink-ill)" strokeWidth="2" />
      <ellipse
        cx="39"
        cy="39"
        rx="29"
        ry="9"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth="2.200"
        transform="rotate(-18 39 39)"
      />
    </svg>
  );
}

export function AheadStars() {
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <path
        d="M26 30h98a6 6 0 0 0 0 12v14a6 6 0 0 0 0 12H26a6 6 0 0 0 0-12V42a6 6 0 0 0 0-12z"
        fill="var(--card)"
        stroke="var(--ink-ill)"
        strokeWidth="2.200"
        transform="rotate(-6 75 50)"
      />
      <path
        d="M56 34v34"
        stroke="var(--ink-ill)"
        strokeWidth="2"
        strokeDasharray="3 4"
        transform="rotate(-6 75 50)"
      />
      <path
        d="M90 40l3 7 7 .8-5 5 1.400 7-6.400-3.600-6.400 3.600 1.400-7-5-5 7-.8z"
        fill="var(--flame)"
        stroke="var(--ink-ill)"
        strokeWidth="1.600"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SkyStrip() {
  const prefix = useId();
  return (
    <svg className="art" viewBox="0 0 150 96" width="150" height="96" aria-hidden="true">
      <line x1="90.4" y1="14.3" x2="91.2" y2="8.3" stroke="var(--home-story-star-line)" strokeWidth="1.8" strokeLinecap="round" />
      <line
        x1="99.0"
        y1="16.6"
        x2="101.3"
        y2="11.0"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="106.7"
        y1="21.0"
        x2="110.4"
        y2="16.3"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="113.0"
        y1="27.3"
        x2="117.7"
        y2="23.6"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="117.4"
        y1="35.0"
        x2="123.0"
        y2="32.7"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="119.7"
        y1="43.6"
        x2="125.7"
        y2="42.8"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="119.7"
        y1="52.4"
        x2="125.7"
        y2="53.2"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="117.4"
        y1="61.0"
        x2="123.0"
        y2="63.3"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="113.0"
        y1="68.7"
        x2="117.7"
        y2="72.4"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="106.7"
        y1="75.0"
        x2="110.4"
        y2="79.7"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="99.0"
        y1="79.4"
        x2="101.3"
        y2="85.0"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="90.4"
        y1="81.7"
        x2="91.2"
        y2="87.7"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="81.6"
        y1="81.7"
        x2="80.8"
        y2="87.7"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="73.0"
        y1="79.4"
        x2="70.7"
        y2="85.0"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="65.3"
        y1="75.0"
        x2="61.6"
        y2="79.7"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="59.0"
        y1="68.7"
        x2="54.3"
        y2="72.4"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="54.6"
        y1="61.0"
        x2="49.0"
        y2="63.3"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="52.3"
        y1="52.4"
        x2="46.3"
        y2="53.2"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="52.3"
        y1="43.6"
        x2="46.3"
        y2="42.8"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="54.6"
        y1="35.0"
        x2="49.0"
        y2="32.7"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="59.0"
        y1="27.3"
        x2="54.3"
        y2="23.6"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="65.3"
        y1="21.0"
        x2="61.6"
        y2="16.3"
        stroke="var(--home-story-star-line)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line x1="73.0" y1="16.6" x2="69.5" y2="8.3" stroke="var(--home-story-star)" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="81.6" y1="14.3" x2="80.8" y2="8.3" stroke="var(--home-story-star-line)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="86" cy="48" r="28" fill="none" stroke="var(--home-story-star-line)" strokeDasharray="2 4" />
      <svg x="63" y="25" viewBox="0 0 100 100" width="46" height="46" aria-hidden="true">
        <defs>
          <radialGradient id={prefix + 'mshg'} cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor="var(--glow2)" stopOpacity=".0" />
            <stop offset="100%" stopColor="var(--glow2)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="40" fill="var(--moon2)" opacity=".75" />
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="var(--orbline)"
          strokeOpacity=".5"
          strokeWidth="1.4"
        />
        <g>
          <path
            d="M50 10A40 40 0 0 0 50 90A31 40 0 0 1 50 10z"
            fill="var(--moon1)"
            stroke="var(--orbline)"
            strokeWidth="1.6"
            strokeOpacity=".85"
          />
        </g>
        <circle cx="38" cy="38" r="3" fill="var(--moon2)" opacity=".25" />
        <circle cx="60" cy="62" r="4.500" fill="var(--moon2)" opacity=".18" />
      </svg>
      <polyline points="116,18 126,12 136,22 130,34" fill="none" stroke="var(--home-story-star-line)" strokeWidth="1.4" />
      <g fill="var(--home-story-star-pale)">
        <circle cx="116" cy="18" r="2.2" />
        <circle cx="126" cy="12" r="2.2" />
        <circle cx="136" cy="22" r="2.2" />
        <circle cx="130" cy="34" r="2.2" />
      </g>
    </svg>
  );
}

export function PanchangStars() {
  return (
    <svg
      className="nostar"
      viewBox="0 0 326 700"
      width="100%"
      height="100%"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <circle cx="125.2" cy="163.7" r="0.63" fill="var(--home-story-star-pale)" opacity="0.95" />
      <circle cx="187.8" cy="481.6" r="0.94" fill="var(--home-story-star-pale)" opacity="0.66" />
      <circle cx="236.7" cy="402.9" r="1.12" fill="var(--home-story-star-pale)" opacity="0.81" />
      <circle cx="270.9" cy="308.1" r="0.62" fill="var(--home-story-star-pale)" opacity="0.53" />
      <circle cx="234.0" cy="119.9" r="1.02" fill="var(--home-story-star-pale)" opacity="0.79" />
      <circle cx="22.9" cy="546.7" r="0.53" fill="var(--home-story-star-pale)" opacity="0.93" />
      <circle cx="271.5" cy="153.4" r="1.08" fill="var(--home-story-star-pale)" opacity="0.85" />
      <circle cx="43.8" cy="467.6" r="0.60" fill="var(--home-story-star-pale)" opacity="0.95" />
      <circle cx="223.1" cy="682.2" r="0.54" fill="var(--home-story-star-pale)" opacity="0.62" />
      <circle cx="201.1" cy="424.9" r="0.65" fill="var(--home-story-star-pale)" opacity="0.94" />
      <circle cx="273.2" cy="212.6" r="0.62" fill="var(--home-story-star-pale)" opacity="0.82" />
      <circle cx="133.5" cy="463.0" r="0.89" fill="var(--home-story-star-pale)" opacity="0.67" />
      <circle cx="10.9" cy="97.4" r="0.87" fill="var(--home-story-star-pale)" opacity="0.85" />
      <circle cx="139.4" cy="519.2" r="0.93" fill="var(--home-story-star-pale)" opacity="0.93" />
      <circle cx="212.3" cy="226.7" r="0.61" fill="var(--home-story-star-pale)" opacity="0.49" />
      <circle cx="16.6" cy="600.8" r="1.20" fill="var(--home-story-star-pale)" opacity="0.86" />
      <circle cx="38.8" cy="461.1" r="0.60" fill="var(--home-story-star-pale)" opacity="0.94" />
      <circle cx="212.4" cy="522.7" r="0.99" fill="var(--home-story-star-pale)" opacity="0.68" />
      <circle cx="273.8" cy="669.5" r="0.69" fill="var(--home-story-star-pale)" opacity="0.69" />
      <circle cx="237.2" cy="474.5" r="0.83" fill="var(--home-story-star-pale)" opacity="0.70" />
      <circle cx="311.7" cy="195.0" r="0.67" fill="var(--home-story-star-pale)" opacity="0.83" />
      <circle cx="92.1" cy="625.0" r="0.76" fill="var(--home-story-star-pale)" opacity="0.96" />
      <circle cx="124.8" cy="616.5" r="1.10" fill="var(--home-story-star-pale)" opacity="0.85" />
      <circle cx="72.2" cy="117.7" r="0.52" fill="var(--home-story-star-pale)" opacity="0.55" />
    </svg>
  );
}

export function Astrolabe({ c }: { c?: ReturnType<typeof catalogue> } = {}) {
  const prefix = useId();
  return (
    <svg viewBox="0 0 340 200" width="100%" aria-hidden="true">
      <g transform="translate(0 0)">
        <line
          x1="108.8"
          y1="16.5"
          x2="109.6"
          y2="8.5"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="126.0"
          y1="20.1"
          x2="128.4"
          y2="12.5"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="142.0"
          y1="27.3"
          x2="146.0"
          y2="20.3"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="156.2"
          y1="37.6"
          x2="161.6"
          y2="31.6"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="168.0"
          y1="50.6"
          x2="174.4"
          y2="45.9"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="176.7"
          y1="65.8"
          x2="184.0"
          y2="62.6"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="182.2"
          y1="82.5"
          x2="190.0"
          y2="80.9"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="184.0"
          y1="100.0"
          x2="192.0"
          y2="100.0"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="182.2"
          y1="117.5"
          x2="190.0"
          y2="119.1"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="176.7"
          y1="134.2"
          x2="184.0"
          y2="137.4"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="168.0"
          y1="149.4"
          x2="174.4"
          y2="154.1"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="156.2"
          y1="162.4"
          x2="161.6"
          y2="168.4"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="142.0"
          y1="172.7"
          x2="146.0"
          y2="179.7"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="126.0"
          y1="179.9"
          x2="128.4"
          y2="187.5"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="108.8"
          y1="183.5"
          x2="109.6"
          y2="191.5"
          stroke="var(--muted)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="91.2"
          y1="183.5"
          x2="90.4"
          y2="191.5"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="74.0"
          y1="179.9"
          x2="71.6"
          y2="187.5"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="58.0"
          y1="172.7"
          x2="54.0"
          y2="179.7"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="43.8"
          y1="162.4"
          x2="38.4"
          y2="168.4"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="32.0"
          y1="149.4"
          x2="25.6"
          y2="154.1"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="23.3"
          y1="134.2"
          x2="16.0"
          y2="137.4"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="17.8"
          y1="117.5"
          x2="10.0"
          y2="119.1"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="16.0"
          y1="100.0"
          x2="8.0"
          y2="100.0"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="17.8"
          y1="82.5"
          x2="10.0"
          y2="80.9"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="23.3"
          y1="65.8"
          x2="16.0"
          y2="62.6"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="32.0"
          y1="50.6"
          x2="25.6"
          y2="45.9"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="43.8"
          y1="37.6"
          x2="38.4"
          y2="31.6"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="58.0"
          y1="27.3"
          x2="54.0"
          y2="20.3"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line x1="74.0" y1="20.1" x2="70.3" y2="8.7" stroke="var(--home-story-star)" strokeWidth="4" strokeLinecap="round" />
        <line x1="91.2" y1="16.5" x2="90.4" y2="8.5" stroke="var(--home-story-sky-rule)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="100" cy="100" r="76" fill="none" stroke="var(--home-story-sky-rule)" strokeDasharray="2 5" />
        <circle cx="100" cy="100" r="46" fill="var(--home-story-art-tone-29)" stroke="var(--home-story-sky-rule)" />
      </g>
      <g transform="translate(57 57)">
        <svg x="0" y="0" viewBox="0 0 100 100" width="86" height="86" aria-hidden="true">
          <defs>
            <radialGradient id={prefix + 'msDg'} cx="50%" cy="50%" r="50%">
              <stop offset="55%" stopColor="var(--glow2)" stopOpacity=".0" />
              <stop offset="100%" stopColor="var(--glow2)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="40" fill="var(--moon2)" opacity=".75" />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="var(--orbline)"
            strokeOpacity=".5"
            strokeWidth="1.4"
          />
          <g>
            <path
              d="M50 10A40 40 0 0 0 50 90A30 40 0 0 1 50 10z"
              fill="var(--moon1)"
              stroke="var(--orbline)"
              strokeWidth="1.6"
              strokeOpacity=".85"
            />
          </g>
          <circle cx="38" cy="38" r="3" fill="var(--moon2)" opacity=".25" />
          <circle cx="60" cy="62" r="4.500" fill="var(--moon2)" opacity=".18" />
        </svg>
      </g>
      <g>
        <polyline points="206,44 224,38 240,50 232,68" fill="none" stroke="var(--home-story-sky-rule)" strokeWidth="1.5" />
        <circle cx="206" cy="44" r="2.6" fill="var(--home-story-star)" />
        <circle cx="224" cy="38" r="2.6" fill="var(--home-story-star)" />
        <circle cx="240" cy="50" r="2.6" fill="var(--home-story-star)" />
        <circle cx="232" cy="68" r="2.6" fill="var(--home-story-star)" />
        <polyline
          points="262,74 276,90 292,94 302,110 282,114"
          fill="none"
          stroke="var(--home-story-sky-rule)"
          strokeWidth="1.5"
        />
        <circle cx="262" cy="74" r="2.6" fill="var(--home-story-star)" />
        <circle cx="276" cy="90" r="2.6" fill="var(--home-story-star)" />
        <circle cx="292" cy="94" r="2.6" fill="var(--home-story-star)" />
        <circle cx="302" cy="110" r="2.6" fill="var(--home-story-star)" />
        <circle cx="282" cy="114" r="2.6" fill="var(--home-story-star)" />
        <path
          d="M246 56C252 60 256 66 258 72"
          stroke="var(--home-story-sky-link)"
          strokeWidth="2"
          fill="none"
          strokeDasharray="3 4"
        />
        <path d="M258 72l-6-2 3-5z" fill="var(--home-story-sky-link)" />
        <text x="206" y="100" fontFamily="Noto Sans" fontSize="12.5" fontWeight="700" fill="var(--home-story-sky-ink)">
          {c?.homeV15Vishakha}
        </text>
        <text x="262" y="132" fontFamily="Noto Sans" fontSize="12.5" fontWeight="700" fill="var(--home-story-sky-ink)">
          {c?.homeV15Anuradha}
        </text>
        <text x="206" y="116" fontFamily="Noto Sans" fontSize="12" fill="var(--home-story-sky-muted)">
          {c?.homeV15SkyNow}
        </text>
        <text x="262" y="148" fontFamily="Noto Sans" fontSize="12" fill="var(--home-story-sky-muted)">
          {c?.homeV15SkyNext}
        </text>
      </g>
    </svg>
  );
}

export function TithiIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M18.5 14.6A7.6 7.6 0 0 1 9.4 5.5a7.6 7.6 0 1 0 9.1 9.1z" />
    </svg>
  );
}

export function NakshatraIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="m12 3.8 2.3 5 5.4.6-4 3.7 1.1 5.4-4.8-2.7-4.8 2.7 1.1-5.4-4-3.7 5.4-.6z" />
    </svg>
  );
}

export function YogaIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.500" />
    </svg>
  );
}

export function KaranaIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function WeekdayIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </svg>
  );
}

export function DirectionIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="8.2" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </svg>
  );
}

export function ChartShortcut() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 4l16 16M20 4L4 20M12 4l8 8-8 8-8-8z" />
    </svg>
  );
}

export function PanchangShortcut() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </svg>
  );
}

export function DatesShortcut() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="m12 3.8 2.3 5 5.4.6-4 3.7 1.1 5.4-4.8-2.7-4.8 2.7 1.1-5.4-4-3.7 5.4-.6z" />
    </svg>
  );
}

export function MatchShortcut() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="9" cy="12" r="5.500" />
      <circle cx="15" cy="12" r="5.500" />
    </svg>
  );
}

export function WorkChipIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <rect x="3.5" y="7.5" width="17" height="12" rx="2.2" />
      <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17M11 12.5v2h2v-2" />
    </svg>
  );
}

export function MoneyChipIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <circle cx="12" cy="12" r="8.2" />
      <path d="M8.6 8.4h6.8M8.6 11h6.8M10.2 8.4c3.6 0 3.6 4.6 0 4.6H9l4.8 3.6" />
    </svg>
  );
}

export function ChangeChipIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M5 19l1-4 9.500-9.500a1.700 1.700 0 0 1 2.400 0l.6.6a1.700 1.700 0 0 1 0 2.400L9 18z" />
    </svg>
  );
}

export function MoonChipIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      style={
        {
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        } as CSSProperties
      }
    >
      <path d="M18.5 14.6A7.6 7.6 0 0 1 9.4 5.5a7.6 7.6 0 1 0 9.1 9.1z" />
    </svg>
  );
}

export function DawnScene() {
  const prefix = useId();
  return (
    <svg
      className="bg"
      viewBox="0 0 390 214"
      preserveAspectRatio="xMidYMid slice"
      width="390"
      height="214"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={prefix + 'sk'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--hero1)" />
          <stop offset="1" stopColor="var(--hero2)" />
        </linearGradient>
        <radialGradient id={prefix + 'sg'} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="var(--glow1)" stopOpacity=".95" />
          <stop offset="1" stopColor="var(--glow2)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="214" fill={'url(#' + prefix + 'sk' + ')'} />
      <circle cx="176.8" cy="66.7" r="1.24" fill="var(--spark)" opacity="0.71" />
      <circle cx="198.0" cy="69.8" r="0.65" fill="var(--spark)" opacity="0.73" />
      <circle cx="244.6" cy="92.8" r="0.58" fill="var(--spark)" opacity="0.62" />
      <circle cx="38.6" cy="94.7" r="1.05" fill="var(--spark)" opacity="0.47" />
      <circle cx="379.2" cy="112.1" r="1.02" fill="var(--spark)" opacity="0.79" />
      <circle cx="64.2" cy="5.7" r="0.92" fill="var(--spark)" opacity="0.48" />
      <circle cx="76.7" cy="31.1" r="0.52" fill="var(--spark)" opacity="0.71" />
      <circle cx="172.3" cy="98.4" r="0.92" fill="var(--spark)" opacity="0.80" />
      <circle cx="194.9" cy="78.2" r="0.87" fill="var(--spark)" opacity="0.60" />
      <circle cx="385.1" cy="115.5" r="1.17" fill="var(--spark)" opacity="0.84" />
      <circle cx="124.4" cy="29.7" r="0.73" fill="var(--spark)" opacity="0.49" />
      <circle cx="296.7" cy="48.8" r="1.18" fill="var(--spark)" opacity="0.66" />
      <circle cx="370.0" cy="98.9" r="0.50" fill="var(--spark)" opacity="0.57" />
      <circle cx="351.7" cy="56.6" r="1.28" fill="var(--spark)" opacity="0.67" />
      <circle cx="31.9" cy="74.5" r="1.12" fill="var(--spark)" opacity="0.60" />
      <circle cx="37.3" cy="41.2" r="1.27" fill="var(--spark)" opacity="0.87" />
      <circle cx="49.1" cy="31.6" r="0.58" fill="var(--spark)" opacity="0.48" />
      <circle cx="308.5" cy="23.9" r="0.95" fill="var(--spark)" opacity="0.70" />
      <circle cx="76.8" cy="86.0" r="0.60" fill="var(--spark)" opacity="0.80" />
      <circle cx="48.5" cy="51.1" r="0.67" fill="var(--spark)" opacity="0.60" />
      <circle cx="374.9" cy="94.0" r="0.74" fill="var(--spark)" opacity="0.94" />
      <circle cx="84.5" cy="48.2" r="1.18" fill="var(--spark)" opacity="0.80" />
      <circle cx="42.3" cy="114.8" r="0.67" fill="var(--spark)" opacity="0.59" />
      <circle cx="299.2" cy="40.8" r="0.74" fill="var(--spark)" opacity="0.49" />
      <circle cx="38.4" cy="69.3" r="0.69" fill="var(--spark)" opacity="0.78" />
      <circle cx="146.0" cy="54.8" r="1.27" fill="var(--spark)" opacity="0.72" />
      <circle cx="96" cy="150" r="92" fill={'url(#' + prefix + 'sg' + ')'} />
      <g stroke="var(--ray)" strokeWidth="2.4" strokeLinecap="round" opacity=".8">
        <line x1="142.0" y1="150.0" x2="154.0" y2="150.0" />
        <line x1="138.5" y1="167.6" x2="149.6" y2="172.2" />
        <line x1="128.5" y1="182.5" x2="137.0" y2="191.0" />
        <line x1="113.6" y1="192.5" x2="118.2" y2="203.6" />
        <line x1="96.0" y1="196.0" x2="96.0" y2="208.0" />
        <line x1="78.4" y1="192.5" x2="73.8" y2="203.6" />
        <line x1="63.5" y1="182.5" x2="55.0" y2="191.0" />
        <line x1="53.5" y1="167.6" x2="42.4" y2="172.2" />
        <line x1="50.0" y1="150.0" x2="38.0" y2="150.0" />
      </g>
      <circle cx="96" cy="150" r="36" fill="var(--orb2)" />
      <circle cx="96" cy="150" r="36" fill="none" stroke="var(--orbline)" strokeWidth="1.5" opacity=".7" />
      <circle cx="86" cy="140" r="26" fill="var(--orb1)" opacity=".7" />
      <g transform="translate(330 62)">
        <svg x="0" y="0" viewBox="0 0 100 100" width="46" height="46" aria-hidden="true">
          <defs>
            <radialGradient id={prefix + 'mbg'} cx="50%" cy="50%" r="50%">
              <stop offset="55%" stopColor="var(--glow2)" stopOpacity=".0" />
              <stop offset="100%" stopColor="var(--glow2)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="40" fill="var(--moon2)" opacity=".75" />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="var(--orbline)"
            strokeOpacity=".5"
            strokeWidth="1.4"
          />
          <g>
            <path
              d="M50 10A40 40 0 0 0 50 90A32 40 0 0 1 50 10z"
              fill="var(--moon1)"
              stroke="var(--orbline)"
              strokeWidth="1.6"
              strokeOpacity=".85"
            />
          </g>
          <circle cx="38" cy="38" r="3" fill="var(--moon2)" opacity=".25" />
          <circle cx="60" cy="62" r="4.500" fill="var(--moon2)" opacity=".18" />
        </svg>
      </g>
      <path d="M0 170 Q70 140 150 168 T300 160 T390 150 V214 H0z" fill="var(--lotus2)" opacity=".5" />
      <path d="M0 186 Q90 160 180 184 T390 176 V214 H0z" fill="var(--leaf)" opacity=".75" />
      <g fill="var(--ink-ill)" opacity=".9">
        <rect x="296" y="150" width="46" height="34" />
        <rect x="302" y="132" width="34" height="20" />
        <rect x="309" y="118" width="20" height="16" />
        <rect x="314" y="108" width="10" height="11" />
        <path d="M319 96l5 12h-10z" />
        <rect x="288" y="168" width="62" height="18" />
      </g>
      <g fill="var(--leafd)">
        <rect x="262" y="160" width="3" height="26" />
        <path d="M263 160c-14-2-22 4-26 10 10-4 18-5 26-4zM263 160c14-2 22 4 26 10-10-4-18-5-26-4zM263 158c0-10 4-16 8-20-2 8-4 14-8 20z" />
      </g>
      <rect y="196" width="390" height="18" fill="var(--leafd)" opacity=".8" />
      <path
        d="M200 66q6-6 12 0q6-6 12 0"
        stroke="var(--ink-ill)"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M236 84q5-5 10 0q5-5 10 0"
        stroke="var(--ink-ill)"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
