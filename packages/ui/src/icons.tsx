import type { ReactNode } from 'react';
const glyphs = {
  Supportive: (
    <>
      <path d="M3 11 A5 5 0 0 1 13 11Z" fill="currentColor" stroke="none" />
      <path
        d="M8 2.5V4.5 M3.2 4.6l1.3 1.3 M12.8 4.6l-1.3 1.3 M1.5 11H14.5"
        strokeWidth="1.4"
      />
    </>
  ),
  Steady: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M4.5 8H11.5" strokeWidth="1.8" />
    </>
  ),
  'Take care': (
    <path d="M8 13.6C4.3 11.2 2 9 2 6.4 2 4.6 3.4 3.2 5.1 3.2c1.2 0 2.2.6 2.9 1.6.7-1 1.7-1.6 2.9-1.6 1.7 0 3.1 1.4 3.1 3.2 0 2.6-2.3 4.8-6 7.2Z" />
  ),
  check: (
    <>
      <circle cx="8" cy="8" r="6.3" fill="currentColor" opacity=".18" />
      <path d="M4.8 8.3l2.2 2.2 4.3-4.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M8 4.6V8l2.4 1.6" />
    </>
  ),
  avoid: (
    <>
      <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="3" />
      <path d="M8 5.2v5.6 M5.2 8h5.6 M3.4 12.6L12.6 3.4" />
    </>
  ),
  leaf: (
    <>
      <path
        d="M13.5 2.5C7 3 3.5 7 3 13.5C9 12.5 12.5 9 13.5 2.5Z"
        fill="currentColor"
        opacity=".9"
      />
      <path d="M3 13.5L9.5 6.5" stroke="var(--card)" strokeWidth="1.1" />
    </>
  ),
  bell: (
    <path d="M2 11.5c2 0 1.8-2.3 1.8-5a4.2 4.2 0 0 1 8.4 0c0 2.7-.2 5 1.8 5ZM6.5 14q1.5 1.7 3 0" />
  ),
  plus: <path d="M8 2v12M2 8h12" />,
  down: <path d="m4 6 4 4 4-4" />,
  home: <path d="m1.5 7 6.5-5.5L14.5 7v7H2V7m4 7V9h4v5" />,
  chart: (
    <>
      <rect x="2" y="2" width="12" height="12" rx="1" />
      <path d="m2 8 6-6 6 6-6 6Z" />
    </>
  ),
  planning: (
    <>
      <rect x="1.7" y="3" width="12.6" height="11" rx="2" />
      <path d="M5 1v4m6-4v4M2 7h12m-7 3h2" />
    </>
  ),
  ask: (
    <path d="M3 2h10q1 0 1 2v6q0 2-2 2H7l-4 3v-3q-2 0-2-2V4q0-2 2-2zm3 5h4" />
  ),
  more: (
    <>
      {[3, 8, 13].map((x) => (
        <circle key={x} cx={x} cy="8" r="1.3" fill="currentColor" />
      ))}
    </>
  ),
} satisfies Record<string, ReactNode>;
export function Icon({
  name,
  size = 13,
}: {
  name: keyof typeof glyphs;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[name]}
    </svg>
  );
}
