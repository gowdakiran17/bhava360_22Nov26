import { Diya, GlyphIcon, Lotus } from '@bhava360/ui';

export function CompatibilityArt() {
  const figure =
    'M16 36c-1.6-3.8-.5-9 1.4-12.3 2.3-4 5.8-3.4 6.1-1.3.6 3-3.6 4-4.9 6.6-1.6 4.5 5.4 8.8 10.2 9.1 3.1.2 5.2-.9 6.1-3.8 1.1 4.5-1.5 8.5-7.1 11.1-6 2.8-13.6 3.3-16-.4-1.9-2.9.1-6.5 4.2-9Z';

  return (
    <svg
      className="more-compatibility-art"
      aria-hidden="true"
      viewBox="0 0 72 72"
    >
      <circle cx="36" cy="36" r="35" className="more-art-disc more-art-pink" />
      <g
        fill="var(--paper)"
        stroke="var(--ink-ill)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      >
        <path d={figure} />
        <path d={figure} transform="translate(72) scale(-1 1)" />
      </g>
      <path
        d="M36 28c-2.5-2.5-4.6-4.6-4.6-7.3 0-3.8 4.1-4.4 4.6-1.1.7-3.3 4.7-2.7 4.7 1.1 0 2.7-2.2 4.8-4.7 7.3Z"
        fill="var(--gold2)"
      />
      <path
        d="M15 53.5q21 6 42 0"
        fill="none"
        stroke="var(--gold)"
        strokeWidth="1.4"
      />
    </svg>
  );
}

const tileArt = {
  panchang: <PanchangArt />,
  reports: <ReportsArt />,
  names: <GlyphIcon name="baby" size={25} />,
  learn: <LearnArt />,
  festivals: (
    <span className="more-art-medallion">
      <Diya />
    </span>
  ),
  numerology: <GlyphIcon name="num" size={25} />,
  western: <GlyphIcon name="wheel" size={25} />,
};

export type TileArtName = keyof typeof tileArt;

export function TileArt({ name }: { name: TileArtName }) {
  return (
    <span className="more-tile-icon" aria-hidden="true">
      {tileArt[name]}
    </span>
  );
}

function PanchangArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36">
      <circle
        cx="18"
        cy="18"
        r="17.5"
        className="more-art-disc more-art-gold"
      />
      <rect
        x="7.5"
        y="10"
        width="21"
        height="19"
        rx="2"
        fill="var(--paper)"
        stroke="var(--ink-ill)"
        strokeWidth=".8"
      />
      <path
        d="M8 14.6h20M12 7.5v4.8m12-4.8v4.8"
        fill="none"
        stroke="var(--ink-ill)"
        strokeWidth=".8"
        strokeLinecap="round"
      />
      <path d="M13 19q-2 2.8 0 4.6 2-1.8 0-4.6Z" fill="var(--gold2)" />
      <circle
        cx="22.5"
        cy="21.6"
        r="2.7"
        fill="none"
        stroke="var(--gold)"
        strokeWidth=".45"
      />
    </svg>
  );
}

function ReportsArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36">
      <g stroke="var(--ink-ill)" strokeWidth=".7" fill="var(--paper)">
        <rect
          x="6.5"
          y="9.5"
          width="11"
          height="12"
          rx="1.8"
          transform="rotate(-9 12 15.5)"
        />
        <rect
          x="15.5"
          y="14"
          width="10.5"
          height="12"
          rx="1.8"
          transform="rotate(5 21 20)"
        />
        <rect
          x="22.5"
          y="7"
          width="11"
          height="12"
          rx="1.8"
          transform="rotate(11 28 13)"
        />
      </g>
      <g
        fill="none"
        stroke="var(--plum)"
        strokeWidth=".85"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10 14.5q1-2 2-.2l-1.3 1.2q-1.1 2.4 1.2 1.6l1.5-3M13.2 15.3l1.5-.6m-1.4-.7.7 3.5" />
        <path d="M18.3 20q1-2 2-.4t.8 2.2q-2 .6-2.8-1.8Zm3.1.6q.7-2.6 1.9-2-.1 2.9-1.9 2Z" />
        <path d="m25.8 14.5 2.7-4.2 1.2 5m-3.2-2.5 2.7.5" />
      </g>
      <path
        d="M5 31q12-4.6 25 0"
        fill="none"
        stroke="var(--gold)"
        strokeWidth=".85"
      />
    </svg>
  );
}

function LearnArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36">
      <circle
        cx="18"
        cy="18"
        r="17.5"
        className="more-art-disc more-art-blue"
      />
      <rect
        x="8"
        y="8"
        width="20"
        height="20"
        rx="1"
        fill="var(--paper)"
        stroke="var(--ink-ill)"
        strokeWidth=".8"
      />
      <path
        d="m8 8 20 20M28 8 8 28M8 18 18 8l10 10-10 10Z"
        fill="none"
        stroke="var(--gold)"
        strokeWidth=".6"
      />
      <path
        d="M18 12.6l1.2 1.2-1.2 1.2-1.2-1.2Zm-4.2 8.1 1.2 1.2-1.2 1.2-1.2-1.2Zm8.3-4 1.2 1.2-1.2 1.2-1.2-1.2Z"
        fill="var(--ink-ill)"
      />
    </svg>
  );
}

export function AboutArt() {
  return (
    <span className="more-art-medallion">
      <Lotus />
    </span>
  );
}
