export function SunMedallion() {
  return <g>
    {Array.from({ length: 16 }, (_, i) =>
      <path key={i} className="premium-ray" d="M0-56Q12-48 0-38Q-12-48 0-56Z" transform={`rotate(${i * 22.5})`} />)}
    <circle className="premium-sun-disc" r="36" />
    <circle className="premium-sun-ring" r="26" />
    {Array.from({ length: 8 }, (_, i) =>
      <ellipse key={i} className="premium-petal" cy="-13" rx="4" ry="9" transform={`rotate(${i * 45})`} />)}
    <circle className="premium-petal" r="4" />
  </g>;
}

export function JourneyArt() {
  return <svg className="premium-journey" viewBox="0 0 224 192" aria-hidden="true">
    <circle cx="147" cy="75" r="75" className="premium-sun-halo" />
    <g transform="translate(147 72) scale(.68)"><SunMedallion /></g>
    <path className="premium-ray" d="M38 34q2 7 9 9-7 2-9 9-2-7-9-9 7-2 9-9Zm48-17q1 4 6 6-5 1-6 6-1-5-6-6 5-2 6-6Zm116 3q1 5 7 7-6 1-7 7-1-6-7-7 6-2 7-7Z" />
    <path className="premium-hill-back" d="M0 133Q49 104 98 121T224 110V192H0Z" />
    <path className="premium-hill" d="M0 158Q52 126 112 146T224 145V192H0Z" />
    <path className="premium-road" d="M41 192C52 175 112 167 105 152S148 128 147 116" />
    <path className="premium-road-dash" d="M41 192C52 175 112 167 105 152S148 128 147 116" />
    <circle className="premium-waypoint" cx="74" cy="170" r="5" />
    <path className="premium-flag" d="M147 115v-24l18 7-18 6" />
    <path className="premium-lotus" d="M195 177q-13-1-22-13 12-2 18 5-8-12-4-20 6 2 8 12-1-13 5-19 6 6 5 19 3-9 9-12 4 8-4 20 6-7 17-5-9 12-22 13Z" />
  </svg>;
}

export function HubArt() {
  return <svg className="premium-hub-art" viewBox="0 0 142 112" aria-hidden="true">
    <circle cx="88" cy="70" r="70" className="premium-sun-halo" />
    <g transform="translate(87 66) scale(1.18)"><SunMedallion /></g>
    <ellipse className="premium-sun-ring" cx="88" cy="67" rx="67" ry="21" transform="rotate(-22 88 67)" />
    <circle className="premium-planet" cx="139" cy="43" r="8" />
    <circle className="premium-planet" cx="46" cy="26" r="3.5" />
    <path className="premium-lotus" d="M77 112q-8-12-7-19 10 2 13 10-4-14 2-23 7 9 6 19 3-15 10-21 5 13 2 24 5-12 14-13 1 11-7 23Z" />
  </svg>;
}

export function CalendarArt() {
  return <svg width="52" height="52" viewBox="0 0 54 54" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="8" width="48" height="43" rx="6" className="premium-calendar-paper" />
    <path d="M3 19h48M14 3v10m27-10v10" className="premium-calendar-line" />
    <circle cx="38" cy="35" r="7" className="premium-sun-ring" />
    <path d="M17 29q5 6 0 11-5-5 0-11Z" className="premium-ray" />
  </svg>;
}

export function WesternArt() {
  return <svg width="35" height="31" viewBox="0 0 36 32" aria-hidden="true" className="premium-western-art">
    <path d="M28 4a7 7 0 1 0 0 12 6 6 0 0 1 0-12ZM3 27h29m-14 0v-7m-4 3 4-3 4 3" />
    <circle cx="11" cy="10" r="6" /><circle cx="11" cy="10" r="1.5" />
  </svg>;
}

export function HealthArt() {
  return <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true" className="premium-health-art">
    <circle cx="18" cy="18" r="15" />
    <path className="premium-pot" d="M11 20h14l-2 9H13Z" />
    <path className="premium-sprout" d="M18 20v-9m0 6Q8 16 9 10q7 0 9 7Zm0-3q1-7 8-7 0 6-8 7Z" />
  </svg>;
}
