import { AreaMedallion } from '@bhava360/ui';

export function ReportAreaArt({
  kind,
}: {
  kind: 'work' | 'love' | 'money' | 'health';
}) {
  if (kind !== 'health') return <AreaMedallion kind={kind} />;
  return (
    <svg aria-hidden="true" width="30" height="30" viewBox="0 0 36 36">
      <circle
        cx="18"
        cy="18"
        r="15"
        fill="var(--goodbg)"
        stroke="var(--gold)"
        strokeWidth=".5"
      />
      <path
        d="M18 24V7m0 6-5-4m5 8-7-4m7 8-7-3m7-5 5-4m-5 8 7-4m-7 8 7-3"
        fill="none"
        stroke="var(--leafd)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M13 24h10l-1.5 6h-7z"
        fill="var(--clay)"
        stroke="var(--orbline)"
      />
      <path d="M12 23h12v2H12z" fill="var(--clay2)" stroke="var(--orbline)" />
    </svg>
  );
}
