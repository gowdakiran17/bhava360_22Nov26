'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { catalogue, legalNotice, type Locale } from '@bhava360/i18n';
import { GlyphIcon, Card, SegmentedControl } from '@bhava360/ui';
import { ConsumerError, consumer } from './consumer';

import { withReturnTo } from '../../lib/return-to';
import { LegalLinks } from '../legal/links';
import { OnboardingConsent, OnboardingHeader, onboardingCopy, type ConsentSelections } from '../welcome/onboarding-views';
import { useOffline } from '../welcome/use-offline';
import { afterSignIn, onboardingLinks } from '../welcome/navigation';

const samplePeople = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev'];
const fixturePhone = (index: number) => '900000000' + (index + 1);
const emptyCode = () => Array<string>(6).fill('');

export function SignIn({
  locale,
  testMode,
  initialChannel = 'phone',
  initialConsent = false,
  returnTo,
}: {
  locale: Locale;
  testMode: boolean;
  initialChannel?: 'phone' | 'email';
  initialConsent?: boolean;
  returnTo?: string;
}) {
  const c = catalogue(locale);
  const t = onboardingCopy(locale);
  const [channel, setChannel] = useState(initialChannel);
  const [email, setEmail] = useState('');
  const [needsConsent, setNeedsConsent] = useState(initialConsent);
  const offline = useOffline();
  const [savingConsent, setSavingConsent] = useState(false);
  const [phone, setPhone] = useState(testMode ? fixturePhone(0) : '');
  const [codeStep, setCodeStep] = useState(false);
  const [verified, setVerified] = useState(false);
  const [digits, setDigits] = useState(emptyCode);
  const [testCode, setTestCode] = useState('');
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [limited, setLimited] = useState(false);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  const waitDuration = limited ? new Intl.ListFormat(locale, { type: 'unit' }).format([
    ...(minutes ? [new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(minutes)] : []),
    ...(remainingSeconds ? [new Intl.NumberFormat(locale, { style: 'unit', unit: 'second', unitDisplay: 'long' }).format(remainingSeconds)] : []),
  ]) : '';
  const [error, setError] = useState('');
  const [pending, setPending] = useState<'send' | 'verify' | null>(null);
  const busy = pending !== null;
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const identifier = channel === 'phone' ? phone.replace(/\s/g, '') : email.trim().toLowerCase();
  const validIdentifier = channel === 'phone' ? /^\d{10}$/.test(identifier) :
    testMode && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
  const { welcome } = onboardingLinks(locale);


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
    if (!limited) {
      setDeadline(0);
      setSeconds(0);
    }
    setCodeStep(false);
    setVerified(false);
    setTestCode('');
    setDigits(emptyCode());
    setError('');
  }

  async function requestCode() {
    if (!validIdentifier || busy || offline || seconds) return;
    setPending('send');
    setError('');
    try {
      const result = await consumer<{ test_code?: string; resend_after_seconds?: number }>(
        locale,
        'otp/request',
        {
          body: { channel, identifier },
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
      setLimited(false);
      const resendAfter = result.resend_after_seconds ?? 30;
      setSeconds(resendAfter);
      setDeadline(Date.now() + resendAfter * 1000);
      setCodeStep(true);
      inputs.current[0]?.focus();
    } catch (failure) {
      if (failure instanceof ConsumerError && failure.status === 429 && failure.retryAfterSeconds) {
        setLimited(true);
        setSeconds(failure.retryAfterSeconds);
        setDeadline(Date.now() + failure.retryAfterSeconds * 1000);
      } else {
        setError((failure instanceof ConsumerError && failure.message) || c.unavailable);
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
    if (busy || offline || code.length !== 6) return;
    setPending('verify');
    setError('');
    try {
      if (!verified) {
        await consumer(locale, 'otp/verify', {
          body: { channel, identifier, code, locale },
        });
        setVerified(true);
      }
      const records = await consumer<{ purpose: string; version: string; granted: boolean }[]>(locale, 'consents');
      const latest = new Map(records.map((record) => [record.purpose, record]));
      const hasConsent = ['adult', 'terms', 'birthDetails'].every((purpose) => {
        const record = latest.get(purpose);
        return record?.granted === true && record.version === legalNotice.version;
      });
      if (hasConsent) await finishSignIn();
      else {
        const url = new URL(location.href);
        url.searchParams.set('step', 'consent');
        history.replaceState(null, '', url);
        setNeedsConsent(true);
      }
    } catch (failure) {
      if (failure instanceof ConsumerError && failure.key === 'invalidCode') {
        const remaining = failure.remaining;
        const hint = remaining === undefined ? '' : remaining === 1 ? c.stateOneTryLeft
          : c.stateTriesLeft.replace('{count}', new Intl.NumberFormat(locale).format(remaining));
        setError([c.stateWrongTitle, c.stateWrongBody, hint].filter(Boolean).join(' '));
      } else {
        setError((failure instanceof ConsumerError && failure.message) || c.unavailable);
      }
      inputs.current[5]?.blur();
    } finally {
      setPending(null);
    }
  }

  async function finishSignIn() {
    const profiles = await consumer<{ id: string; relation: string }[]>(locale, 'profiles');
    const first = profiles.find((profile) => profile.relation === 'self') ?? profiles[0];
    if (first) await consumer(locale, 'profiles/' + encodeURIComponent(first.id) + '/switch', { body: {} });
    window.location.assign(afterSignIn(locale, profiles, returnTo));
  }

  async function saveConsent(selection: ConsentSelections) {
    if (savingConsent || offline) return;
    setSavingConsent(true);
    setError('');
    try {
      await consumer(locale, 'consents', { body: { ...selection, consent_version: legalNotice.version } });
      window.location.assign(withReturnTo('/welcome?step=reminders&lang=' + locale, returnTo));
    } catch (failure) {
      setError((failure instanceof ConsumerError && failure.message) || c.unavailable);
      setSavingConsent(false);
    }
  }

  if (needsConsent) return <main className="onboarding-flow" lang={locale}>
    <OnboardingConsent locale={locale} pending={savingConsent} error={error} back={welcome} offline={offline}
      onSubmit={saveConsent} legalLinks={<LegalLinks locale={locale} from="consent" />} />
  </main>;

  const address = channel === 'email' ? identifier :
    '+91 ' + identifier.slice(0, 5) + ' ' + identifier.slice(5);
  return (
    <main className="onboarding-flow signin" lang={locale}>
      <OnboardingHeader title={codeStep ? t('verify-code.title') : c['admin.signIn']}
        back={codeStep ? changeNumber : welcome} backLabel={c.dsBack} />
      <form onSubmit={submit} className="onboarding-flow">
        {offline && <p role="status">{c.offlineBody}</p>}
        <h2>{codeStep ? t('verify-code.1') : channel === 'phone' ? t('sign-in-phone.1') : t('sign-in-email.1')}</h2>
        {codeStep && <>
          <p>{t('verify-code.sent').replace('{identifier}', address)}</p>
          <button className="onboarding-text-button" type="button" disabled={busy} onClick={changeNumber}>
            {channel === 'phone' ? c.loginChangeNumber : t('sign-in-email.change')}
          </button>
        </>}
        {!codeStep && <>
          {channel === 'phone' && <p>{t('sign-in-phone.2')}</p>}
          <SegmentedControl label={c['admin.signIn']} value={channel} options={[
            { key: 'phone', label: t('sign-in-email.2') }, { key: 'email', label: t('sign-in-email.3') },
          ]} onChange={(value) => { if (!busy) { setChannel(value); setError(''); } }} />
        </>}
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
        ) : channel === 'phone' ? (
          <>
            <label htmlFor="signin-number">{c.decisionsMobile}</label>
            <div className="signin-phone">
              <span aria-hidden="true">+91</span>
              <input id="signin-number" type="tel" autoComplete="tel-national" value={phone} disabled={busy}
                onChange={event => { setPhone(event.target.value.replace(/[^\d ]/g, '').slice(0, 20)); setError(''); }} />
            </div>
            <p className="onboarding-small">{t('sign-in-phone.3')}</p>
            {testMode && <Card title={t('sign-in-phone.4')}>
              <p>{t('sign-in-phone.5')}</p>
              <div className="signin-fixtures">
                {samplePeople.map((name, index) => <button type="button" key={name} disabled={busy}
                  aria-pressed={identifier === fixturePhone(index)}
                  onClick={() => { setPhone(fixturePhone(index)); setError(''); }}>{name}</button>)}
              </div>
            </Card>}
          </>
        ) : (
          <>
            <label className="onboarding-field">{t('sign-in-email.4')}
              <input type="email" autoComplete="email" value={email} disabled={busy} maxLength={254}
                placeholder={t('sign-in-email.5')} onChange={(event) => { setEmail(event.target.value); setError(''); }} />
            </label>
            {!testMode && <Card title={c['admin.comingSoon']}><p>{t('sign-in-email.6')}</p></Card>}
          </>
        )}
        {codeStep && <button className="onboarding-text-button" type="button" onClick={requestCode}
          disabled={busy || !!seconds || verified || offline}>
          {seconds && !limited ? t('verify-code.resend').replace('{time}', '0:' + String(seconds).padStart(2, '0')) :
            pending === 'send' ? c.loginSending : c.loginResend}
        </button>}
        {limited && seconds > 0 && <p className="signin-error" role="timer">
          {c.otpWaitDuration.replace('{duration}', waitDuration)}
        </p>}
        {error && <p className="signin-error" role="alert">{error}</p>}
        <footer className="onboarding-actions">
          <SignInSubmit locale={locale} codeStep={codeStep} pending={pending}
            valid={!offline && (codeStep ? digits.join('').length === 6 : validIdentifier && !seconds)} />
          {!codeStep && channel === 'phone' && <div className="onboarding-small">
            {t('sign-in-phone.6')}
            <LegalLinks locale={locale} from="signin" />
          </div>}
        </footer>
      </form>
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
  const label = codeStep ? (busy ? c.loginVerifying : onboardingCopy(locale)('verify-code.2')) : (busy ? c.loginSending : c.loginSend);
  return (
    <button type="submit" className="signin-primary" aria-busy={busy || undefined}
      disabled={pending !== null || !valid}>
      {label}{' '}<GlyphIcon name="chev" size={16} />
    </button>
  );
}
