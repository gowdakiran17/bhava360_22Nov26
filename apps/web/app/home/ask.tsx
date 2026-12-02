import { catalogue, type Locale } from '@bhava360/i18n';
import { SendIcon } from './illustrations';
export function Ask({
  locale,
  href,
  prompts,
}: {
  locale: Locale;
  href: string;
  prompts: string[];
}) {
  const c = catalogue(locale);
  return (
    <>
      <p className="ask-sub">{c.homeAskSubtitle}</p>
      <form action="/ask">
        <label className="sr-only" htmlFor="home-question">
          {c.homeAskQuestion}
        </label>
        {href.includes('?') && (
          <input type="hidden" name="lang" value={locale} />
        )}
        <input id="home-question" name="q" placeholder={c.homeAskHint} />
        <button aria-label={c.homeAskSend}>
          <SendIcon />
        </button>
      </form>
      {prompts.map((prompt) => (
        <a
          className="ask-prompt"
          href={
            href +
            (href.includes('?') ? '&' : '?') +
            'q=' +
            encodeURIComponent(prompt)
          }
          key={prompt}
        >
          {prompt} <span aria-hidden="true">&gt;</span>
        </a>
      ))}
    </>
  );
}
