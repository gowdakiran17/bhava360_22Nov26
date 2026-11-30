import { useId } from 'react';
export function SunOrb() {
  const id = useId();
  return (
    <svg data-testid="SunOrb" aria-hidden="true" viewBox="0 0 144 144">
      <defs>
        <radialGradient id={id} cx=".34" cy=".27" r=".82">
          <stop stopColor="var(--orb1)" />
          <stop offset=".63" stopColor="var(--orb2)" />
          <stop offset="1" stopColor="var(--orb3)" />
        </radialGradient>
      </defs>
      <g transform="translate(72 72)">
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + i * 22.5 + ')'}
            d="M0-52Q-8-60-1-70Q8-61 0-52Z"
            fill="var(--ray)"
          />
        ))}
        <circle
          r="51"
          fill="none"
          stroke="var(--orbline)"
          strokeDasharray="1 5"
        />
        <circle r="44" fill={'url(#' + id + ')'} stroke="var(--orbline)" />
        {Array.from({ length: 8 }, (_, i) => (
          <ellipse
            key={i}
            transform={'rotate(' + i * 45 + ')'}
            cy="-17"
            rx="5"
            ry="12"
            fill="var(--orbline)"
            opacity=".46"
          />
        ))}
        <circle r="5" fill="var(--orbline)" />
      </g>
    </svg>
  );
}
export function CrescentMoon() {
  return (
    <svg data-testid="CrescentMoon" aria-hidden="true" viewBox="0 0 80 80">
      <path
        d="M57 10C25 11 22 51 58 59C42 74 15 61 15 39C15 19 34 6 57 10Z"
        fill="var(--moon2)"
        stroke="var(--orbline)"
      />
      <path
        d="M51 12C25 18 25 50 52 59C30 57 21 45 24 32Q28 16 51 12Z"
        fill="var(--moon1)"
      />
    </svg>
  );
}
export function Lotus() {
  return (
    <svg data-testid="Lotus" aria-hidden="true" viewBox="0 0 90 70">
      <g stroke="var(--orbline)" strokeWidth=".8">
        <path
          d="M45 56Q14 56 8 24Q29 25 45 48Q60 25 82 24Q74 55 45 56Z"
          fill="var(--lotus2)"
        />
        <path
          d="M45 54Q22 48 23 14Q40 24 45 43Q49 25 66 14Q69 44 45 54Z"
          fill="var(--lotus3)"
        />
        <path d="M45 53Q26 33 45 4Q62 31 45 53Z" fill="var(--lotus1)" />
      </g>
      <path
        d="M8 57Q29 48 45 57Q55 52 82 56Q61 68 45 60Q22 68 8 57Z"
        fill="var(--leaf)"
      />
    </svg>
  );
}
export function Diya() {
  return (
    <svg data-testid="Diya" aria-hidden="true" viewBox="0 0 88 74">
      <path
        d="M41 39Q31 29 47 8Q46 20 51 25Q55 37 44 41Z"
        fill="var(--flame)"
      />
      <path
        d="M11 43Q40 50 77 39Q68 64 43 65Q22 63 11 43Z"
        fill="var(--clay)"
        stroke="var(--orbline)"
      />
      <ellipse
        cx="44"
        cy="41"
        rx="33"
        ry="6"
        fill="var(--clay2)"
        stroke="var(--orbline)"
      />
      <path d="m41 41 3-9" stroke="var(--orbline)" strokeWidth="2" />
    </svg>
  );
}
