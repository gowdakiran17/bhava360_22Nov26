import { useId } from 'react';

export function SignInMoon({ className }: { className: string }) {
  const fill = useId();
  return (
    <svg className={className} viewBox="0 0 120 110" aria-hidden="true">
      <defs>
        <linearGradient id={fill} x2="0.8" y2="1">
          <stop stopColor="var(--glow1)" />
          <stop offset=".58" stopColor="var(--orb2)" />
          <stop offset="1" stopColor="var(--orb3)" />
        </linearGradient>
      </defs>
      <path
        fill={'url(#' + fill + ')'}
        d="M77 10C35-5 6 27 10 62c4 35 45 52 74 29 5-4 1-8-4-7C31 95 27 31 76 19c7-2 7-7 1-9Z"
      />
      <path
        fill={'url(#' + fill + ')'}
        d="m97 35 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z"
      />
    </svg>
  );
}
