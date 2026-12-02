// Small, decorative Home illustrations. The accompanying titles carry their meaning.
export function AreaMedallion({ kind }: { kind: 'work' | 'money' | 'love' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="30"
      height="30"
      aria-hidden="true"
      fill="none"
      stroke="var(--ink-ill)"
      strokeWidth=".9"
      strokeLinejoin="round"
    >
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="var(--chip)"
        stroke="var(--chipline)"
      />
      {kind === 'work' ? (
        <>
          <path d="M7 8h14v17H7z" fill="var(--car1)" />
          <path d="M10 7h11v16H10z" fill="var(--paper)" />
          <path d="M12 11h6m-6 3h5m-5 3h3" stroke="var(--car2)" />
          <path d="m16 20 6-13 3 1-6 13-4 3z" fill="var(--marigold)" />
        </>
      ) : kind === 'money' ? (
        <>
          <path d="m12 6 4 1 4-1-2 5h-4z" fill="var(--leaf)" />
          <path
            d="M13 11c-3 3-7 6-6 10 1 6 17 6 18 0 0-4-4-8-7-10z"
            fill="var(--orb2)"
          />
          <ellipse cx="16" cy="19" rx="4" ry="3" fill="var(--gold2)" />
          <path d="M13 11h6" strokeWidth="2" />
        </>
      ) : (
        <>
          <circle cx="11" cy="12" r="3" fill="var(--clay2)" />
          <circle cx="21" cy="12" r="3" fill="var(--clay2)" />
          <path d="M6 17q5-5 10 1 5-6 10-1l-2 5H8z" fill="var(--lotus1)" />
          <path d="M7 20q9 7 18 0" stroke="var(--lotus2)" />
        </>
      )}
    </svg>
  );
}
export function FeedbackIcon({ down }: { down: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 20 20"
      style={down ? { transform: 'rotate(180deg)' } : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M2 8h3v9H2zM5 9l4-5V2q3-1 3 2l-1 4h5q2 0 1.5 2L16 16q-.3 1-2 1H8l-3-1z" />
    </svg>
  );
}
export function SendIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
    >
      <path d="m2 9 15-6-5 14-3-6zM9 11l8-8" />
    </svg>
  );
}
