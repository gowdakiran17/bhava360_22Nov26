import { GlyphIcon } from '@bhava360/ui';

export function MeOrb() {
  return (
    <span className="me-orb" aria-hidden="true">
      <GlyphIcon name="spark" size={19} />
    </span>
  );
}

export function MeMandala() {
  return (
    <svg className="me-mandala" viewBox="-94 -94 188 188" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.1">
        <circle r="92" />
        <circle r="75" />
        {Array.from({ length: 6 }, (_, index) => (
          <ellipse key={index} rx="89" ry="11" transform={`rotate(${index * 30})`} />
        ))}
      </g>
      <g fill="currentColor">
        {Array.from({ length: 24 }, (_, index) => (
          <circle key={index} cx="85.5" r="2.2" transform={`rotate(${index * 15})`} />
        ))}
      </g>
    </svg>
  );
}

export function MonitorIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="4" y="5" width="16" height="11" rx="1" />
      <path d="M12 16v4m-4 0h8" />
    </svg>
  );
}
