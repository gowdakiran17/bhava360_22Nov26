'use client';

import { StateMessage } from '../global-states';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { catalogue, legalNotice, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from '@bhava360/ui';
import { ConsumerError, consumer } from './consumer';

import { LegalLinks, legalHref } from '../legal/links';
import { SignInMoon } from './moon';
import { afterSignIn, onboardingLinks } from '../welcome/navigation';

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
  const consentId = useId();
  const [adultConsent, setAdultConsent] = useState(false);
  const [birthConsent, setBirthConsent] = useState(false);
  const consentReady = adultConsent && birthConsent;
  const [phone, setPhone] = useState(testMode ? fixturePhone(0) : '');
  const [codeStep, setCodeStep] = useState(false);
  const [verified, setVerified] = useState(false);
  const [digits, setDigits] = useState(emptyCode);
  const [testCode, setTestCode] = useState('');
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [otpFailure, setOtpFailure] = useState<{ locked: boolean; remaining?: number }>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState<'send' | 'verify' | null>(null);
  const busy = pending !== null;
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
    setOtpFailure(undefined);
    setCodeStep(false);
    setVerified(false);
    setTestCode('');
    setDigits(emptyCode());
    setError('');
  }

  async function requestCode() {
    if (!validPhone || !consentReady || busy) return;
    setOtpFailure(undefined);
    setPending('send');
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
      setVerified(false);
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
      setPending(null);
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
    setPending('verify');
    setError('');
    try {
      if (!verified) {
        await consumer(locale, 'otp/verify', {
          body: { channel: 'phone', identifier, code, locale },
        });
        setVerified(true);
      }
      try {
        const records = await consumer<{ purpose: string; version: string; granted: boolean }[]>(
          locale,
          'consents',
        );
        // The API lists records oldest first.
        const latest = new Map(records.map((record) => [record.purpose, record]));
        const version = legalNotice.version;
        const hasConsent = ['adult', 'terms', 'birthDetails'].every((purpose) => {
          const record = latest.get(purpose);
          return record?.granted === true && record.version === version;
        });
        if (!hasConsent) {
          await consumer(locale, 'consents', {
            body: { adult: true, terms: true, birthDetails: true, consent_version: version },
          });
        }
      } catch {
        setError(c.unavailable);
        setPending(null);
        return;
      }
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
        window.location.assign(afterSignIn(locale, profiles));
      } catch {
        window.location.assign(onboardingLinks(locale).add);
      }
    } catch (failure) {
      if (failure instanceof ConsumerError && (failure.status === 429 || failure.key === 'invalidCode')) {
        setOtpFailure({ locked: failure.status === 429, remaining: failure.remaining });
        setError('');
      } else {
        setError((failure instanceof ConsumerError && failure.message) || c.unavailable);
      }
      inputs.current[5]?.blur();
      setPending(null);
    }
  }

  return (
    <main className="signin" lang={locale}>
      <header className="signin-brand">
        {codeStep ? <button type="button" onClick={changeNumber} aria-label={c.dsBack}>
          <GlyphIcon name="back" size={20} />
        </button> : <a href={'/?lang=' + locale} aria-label={c.dsBack}><GlyphIcon name="chev" size={20} /></a>}
        <span>
          {codeStep ? c.stateVerify : <>Bhava<em>360</em></>}
        </span>
      </header>
      <SignInMoon className="signin-moon" />
      {otpFailure?.locked ? <StateMessage icon="lockx" tone="warn" title={c.stateLockedTitle} body={c.stateLockedBody}>
        <button className="global-state-link" type="button" onClick={changeNumber}>{c.loginChangeNumber}</button>
      </StateMessage> : <form onSubmit={submit} className="signin-card">
        <div className="signin-step">
          <span>{c.loginSaveChart}</span>
          <span>{codeStep ? c.loginStepTwo : c.loginStepOne}</span>
        </div>
        <div className="signin-track" data-second={codeStep} aria-hidden="true">
          <span />
          <span />
        </div>
        <h1>
          {codeStep ? c.stateCode : <>{c.loginNumberStart}<br /><em>{c.loginNumberAccent}</em></>}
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
            <div className="signin-consents">
              <div className="signin-consent">
                <input
                  id={consentId}
                  type="checkbox"
                  aria-labelledby={consentId + '-label'}
                  checked={adultConsent}
                  disabled={busy}
                  onChange={(event) => setAdultConsent(event.target.checked)}
                  required
                />
                <span id={consentId + '-label'}>
                  {c['legal.adultConsent'].split(/(\{terms\}|\{privacy\})/).map((part, index) =>
                    part === '{terms}' || part === '{privacy}' ? (
                      <a key={part} href={legalHref(part === '{terms}' ? 'terms' : 'privacy', locale, 'signin')}>
                        {part === '{terms}' ? c['legal.terms'] : c['legal.privacy']}
                      </a>
                    ) : <label key={index} htmlFor={consentId}>{part}</label>,
                  )}
                </span>
              </div>
              <label className="signin-consent">
                <input type="checkbox" checked={birthConsent} disabled={busy}
                  onChange={(event) => setBirthConsent(event.target.checked)} required />
                <span>{c['legal.birthConsent']}</span>
              </label>
              <p className="signin-consent-hint" role="status">
                {!consentReady && c['legal.consentHint']}
              </p>
            </div>
          </>
        )}
        {otpFailure && <div className="state-warning" role="alert">
          <strong>{c.stateWrongTitle}</strong>
          <p>{c.stateWrongBody}{otpFailure.remaining !== undefined && ' ' + (otpFailure.remaining === 1 ? c.stateOneTryLeft : c.stateTriesLeft.replace(
            '{count}', new Intl.NumberFormat(locale).format(otpFailure.remaining),
          ))}</p>
        </div>}
        {error && (
          <p className="signin-error" role="alert">
            {error}
          </p>
        )}
        <SignInSubmit locale={locale} codeStep={codeStep} pending={pending}
          valid={codeStep ? digits.join('').length === 6 : validPhone && consentReady} />
        {codeStep && (
          <div className="signin-actions">
            <button
              type="button"
              onClick={requestCode}
              disabled={busy || !!seconds}
            >
              {seconds && !otpFailure
                ? c.loginResendWait.replace(
                    '{time}',
                    '0:' + String(seconds).padStart(2, '0'),
                  )
                : pending === 'send' ? c.loginSending : c.loginResend}
            </button>
            <button type="button" disabled={busy} onClick={changeNumber}>
              {c.loginChangeNumber}
            </button>
          </div>
        )}
      </form>}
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
      <footer><LegalLinks locale={locale} from="signin" /></footer>
    </main>
  );
}

export function SignInSubmit({ locale, codeStep, pending, valid }: {
  locale: Locale;
  codeStep: boolean;
  pending: 'send' | 'verify' | null;
  valid: boolean;
}) {
  const c = catalogue(locale);
  const busy = pending === (codeStep ? 'verify' : 'send');
  const label = codeStep ? (busy ? c.loginVerifying : c.loginVerify) : (busy ? c.loginSending : c.loginSend);
  return (
    <button type="submit" className="signin-primary" aria-busy={busy || undefined}
      disabled={pending !== null || !valid}>
      {label}{' '}<GlyphIcon name="chev" size={16} />
    </button>
  );
}
