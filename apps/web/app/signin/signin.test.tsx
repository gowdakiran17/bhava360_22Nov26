import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue } from '@bhava360/i18n';
import { expect, it } from 'vitest';
import { SignInSubmit } from './signin';

it.each(['en', 'kn', 'hi'] as const)('describes both disabled OTP actions in %s', locale => {
  const c = catalogue(locale);
  for (const [pending, label] of [['send', c.loginSending], ['verify', c.loginVerifying]] as const) {
    const html = renderToStaticMarkup(
      <SignInSubmit locale={locale} codeStep={pending === 'verify'} pending={pending} valid />,
    );
    expect(html).toContain(label);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('disabled=""');
  }
});
