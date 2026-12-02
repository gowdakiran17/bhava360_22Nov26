import { createElement } from 'react';
import { glyphs, type GlyphName } from './glyphs';
export function GlyphIcon({
  name,
  size = 19,
}: {
  name: GlyphName;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[name].map(([tag, props], key) =>
        createElement(tag, { ...props, key }),
      )}
    </svg>
  );
}
