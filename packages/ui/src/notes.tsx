import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from './glyph-icon';
export function AIBadge({ label }: { label?: string }) {
  return label?.trim() ? (
    <span className="ai-badge" data-testid="AIBadge">
      {label}
    </span>
  ) : null;
}
export function AINote({
  locale,
  children,
}: {
  locale: Locale;
  children?: string;
}) {
  const c = catalogue(locale);
  return children?.trim() ? (
    <aside className="ai-note">
      <AIBadge label={c.dsAIReading} />
      <p>{children}</p>
    </aside>
  ) : null;
}
export function TraditionalNote({
  locale,
  children,
}: {
  locale: Locale;
  children?: string;
}) {
  return (
    <aside className="trad-note">
      <GlyphIcon name="flame" />
      <strong>{catalogue(locale).dsTraditional}</strong>
      {children && <p>{children}</p>}
    </aside>
  );
}
