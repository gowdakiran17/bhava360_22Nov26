'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { ConsumerError, consumer } from './consumer';

const samplePeople = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'];
const fixturePhone = (index: number) => '900000000' + (index + 1);
const emptyCode = () => Array<string>(6).fill('');

export function SignIn({
  locale,
  testMode,
}: {
  locale: Locale;
  testMode: boolean;
}) {
  const c = catalogue(locale);
  const [phone, setPhone] = useState(testMode ? fixturePhone(0) : '');
  const [codeStep, setCodeStep] = useState(false);
  const [digits, setDigits] = useState(emptyCode);
  const [testCode, setTestCode] = useState('');
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const identifier = phone.replace(/\s/g, '');
  const validPhone = /^\d{10}$/.test(identifier);

  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  useEffect(() => {
    if (codeStep) inputs.current[0]?.focus();
  }, [codeStep]);

  function changeNumber() {
    setCodeStep(false);
    setTestCode('');
    setDigits(emptyCode());
    setError('');
  }

  async function requestCode() {
    if (!validPhone || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await consumer<{ test_code?: string }>(
        locale,
        'otp/request',
        {
          body: { channel: 'phone', identifier },
        },
      );
      const visibleCode =
        testMode && /^\d{6}$/.test(result.test_code ?? '')
          ? result.test_code!
          : '';
      if (testMode && !visibleCode) {
        setError(c.loginFixturesOnly);
        return;
      }
      setTestCode(visibleCode);
      setDigits(emptyCode());
      setSeconds(30);
      setDeadline(Date.now() + 30000);
      setCodeStep(true);
      inputs.current[0]?.focus();
    } catch (failure) {
      setError(
        (failure instanceof ConsumerError && failure.message) || c.unavailable,
      );
      if (
        codeStep &&
        failure instanceof ConsumerError &&
        failure.status === 429
      ) {
        setSeconds(30);
        setDeadline(Date.now() + 30000);
      }
    } finally {
      setBusy(false);
    }
  }

  function enterDigits(index: number, value: string) {
    const entered = value.replace(/\D/g, '').slice(0, 6);
    if (entered.length === 6) {
      setDigits(entered.split(''));
      inputs.current[5]?.focus();
      return;
    }
    setDigits((previous) =>
      previous.map((digit, i) => (i === index ? entered.slice(-1) : digit)),
    );
    if (entered && index < 5) inputs.current[index + 1]?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!codeStep) return requestCode();
    const code = digits.join('');
    if (busy || code.length !== 6) return;
    setBusy(true);
    setError('');
    try {
      await consumer(locale, 'otp/verify', {
        body: { channel: 'phone', identifier, code, locale },
      });
      // New consumer sessions have no active profile. Use the existing switch endpoint.
      try {
        const profiles = await consumer<{ id: string; relation: string }[]>(
          locale,
          'profiles',
        );
        const first =
          profiles.find((profile) => profile.relation === 'self') ??
          profiles[0];
        if (first)
          await consumer(
            locale,
            'profiles/' + encodeURIComponent(first.id) + '/switch',
            { body: {} },
          );
        window.location.assign('/?lang=' + locale);
      } catch {
        window.location.assign('/more/me/family?lang=' + locale);
      }
    } catch (failure) {
      setError(
        (failure instanceof ConsumerError && failure.message) || c.unavailable,
      );
      inputs.current[5]?.blur();
      setBusy(false);
    }
  }

  return (
    <main className="signin" lang={locale}>
      <header className="signin-brand">
        <a href={'/?lang=' + locale} aria-label={c.dsBack}>
          ←
        </a>
        <span>
          Bhava<em>360</em>
        </span>
      </header>
      <svg className="signin-moon" viewBox="0 0 120 110" aria-hidden="true">
        <defs>
          <linearGradient id="signin-moon-fill" x2="0.8" y2="1">
            <stop stopColor="var(--glow1)" />
            <stop offset=".58" stopColor="var(--orb2)" />
            <stop offset="1" stopColor="var(--orb3)" />
          </linearGradient>
        </defs>
        <path
          fill="url(#signin-moon-fill)"
          d="M77 10C35-5 6 27 10 62c4 35 45 52 74 29 5-4 1-8-4-7C31 95 27 31 76 19c7-2 7-7 1-9Z"
        />
        <path
          fill="url(#signin-moon-fill)"
          d="m97 35 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z"
        />
      </svg>
      <form onSubmit={submit} className="signin-card">
        <div className="signin-step">
          <span>{c.loginSaveChart}</span>
          <span>{codeStep ? c.loginStepTwo : c.loginStepOne}</span>
        </div>
        <div className="signin-track" data-second={codeStep} aria-hidden="true">
          <span />
          <span />
        </div>
        <h1>
          {codeStep ? c.loginEnter : c.loginNumberStart}
          <br />
          <em>{codeStep ? c.loginCodeAccent : c.loginNumberAccent}</em>
        </h1>
        <p>
          {codeStep
            ? c.loginCodeFor.replace(
                '{number}',
                '+91 ····· ' + identifier.slice(-5),
              )
            : c.loginPhoneHelp}
        </p>
        {codeStep ? (
          <>
            {testMode && testCode && (
              <div className="signin-test-code">
                <span>
                  {c.loginTestCode} <strong dir="ltr">{testCode}</strong>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => enterDigits(0, testCode)}
                >
                  {c.loginFill}
                </button>
              </div>
            )}
            <div
              className="signin-otp"
              role="group"
              aria-label={c.loginCodeAccent}
            >
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(input) => {
                    inputs.current[index] = input;
                  }}
                  aria-label={c.loginDigit.replace('{n}', String(index + 1))}
                  inputMode="numeric"
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  value={digit}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => enterDigits(index, event.target.value)}
                  onPaste={(event) => {
                    event.preventDefault();
                    enterDigits(index, event.clipboardData.getData('text'));
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Backspace' && !digit && index > 0)
                      inputs.current[index - 1]?.focus();
                  }}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="signin-phone">
              <span aria-hidden="true">+91</span>
              <input
                aria-label={c.loginNumberAccent}
                type="tel"
                autoComplete="tel-national"
                value={phone}
                disabled={busy}
                onChange={(event) => {
                  setPhone(
                    event.target.value.replace(/[^\d ]/g, '').slice(0, 20),
                  );
                  setError('');
                }}
              />
            </div>
            <p className="signin-valid" aria-live="polite">
              {validPhone && '✓ ' + c.loginLooksRight}
            </p>
          </>
        )}
        {error && (
          <p className="signin-error" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="signin-primary"
          disabled={
            busy || (codeStep ? digits.join('').length !== 6 : !validPhone)
          }
        >
          {codeStep ? c.loginVerify : c.loginSend}{' '}
          <span aria-hidden="true">→</span>
        </button>
        {codeStep && (
          <div className="signin-actions">
            <button
              type="button"
              onClick={requestCode}
              disabled={busy || !!seconds}
            >
              {seconds
                ? c.loginResendWait.replace(
                    '{time}',
                    '0:' + String(seconds).padStart(2, '0'),
                  )
                : c.loginResend}
            </button>
            <button type="button" disabled={busy} onClick={changeNumber}>
              {c.loginChangeNumber}
            </button>
          </div>
        )}
      </form>
      {!codeStep && (
        <>
          {testMode && (
            <aside className="signin-fixtures">
              <p>{c.loginTestNote}</p>
              <div>
                {samplePeople.map((name, index) => (
                  <button
                    key={name}
                    type="button"
                    disabled={busy}
                    aria-pressed={identifier === fixturePhone(index)}
                    onClick={() => {
                      setPhone(fixturePhone(index));
                      setError('');
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </aside>
          )}
          <ul className="signin-benefits">
            <li>{c.loginKeepChart}</li>
            <li>{c.loginYourLanguage}</li>
            <li>{c.loginPhoneUse}</li>
          </ul>
        </>
      )}
    </main>
  );
}
