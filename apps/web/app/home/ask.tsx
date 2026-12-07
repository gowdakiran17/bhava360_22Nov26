import { catalogue, type Locale } from '@bhava360/i18n';
import { askHref } from '../ask/prefill';
import { SendIcon } from './illustrations';
export function Ask({
  locale,
  href,
  prompts, compact = false, hint,
}: {
  locale: Locale;
  href: string;
  prompts: string[];
  compact?: boolean;
  hint?: string;
}) {
  const c = catalogue(locale);
  return (
    <>
      {!compact && <p className="ask-sub">{c.homeAskSubtitle}</p>}
      <form action="/ask">
        <label className="sr-only" htmlFor="home-question">
          {c.homeAskQuestion}
        </label>
        {href.includes('?') && (
          <input type="hidden" name="lang" value={locale} />
        )}
        <input id="home-question" name="question" maxLength={1000} placeholder={hint ?? c.homeAskHint} />
        <button aria-label={c.homeAskSend}>
          <SendIcon />
        </button>
      </form>
      {prompts.map((prompt) => (
        <a
          className="ask-prompt"
          href={askHref(locale, prompt)}
          key={prompt}
        >
          {prompt} <span aria-hidden="true">&gt;</span>
        </a>
      ))}
    </>
  );
}
