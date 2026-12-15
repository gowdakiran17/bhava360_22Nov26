'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { catalogue, type Locale } from '../../../packages/i18n/src';
import { staffCopy } from './staff-copy';

type Step = { enrollment?: string } | undefined;

export function SignIn({ brand, locale = 'en' }: { brand: ReactNode; locale?: Locale }) {
  const copy = catalogue(locale);
  const [step, setStep] = useState<Step>();
  const [useRecovery, setUseRecovery] = useState(false);
  const [codes, setCodes] = useState<string[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const goToDashboard = () => window.location.replace('/dashboard' + (locale === 'en' ? '' : '?lang=' + locale));

  function startOver() {
    setStep(undefined);
    setUseRecovery(false);
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const fallback = step ? copy['admin.staffVerificationFailed'] : copy['admin.staffSignInFailed'];
    const payload = !step
      ? { email: String(fields.get('email')).trim().toLowerCase(), password: fields.get('password') }
      : useRecovery ? { recovery_code: fields.get('recovery_code') } : { code: fields.get('code') };
    form.reset();
    setBusy(true);
    setError('');
    try {
      const reply = await fetch(step ? '/staff/verify' : '/staff/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!reply.ok) {
        const data = await reply.json().catch(() => ({}));
        if (step && data.error === staffCopy['admin.staffLoginRequired']) {
          startOver();
          setError(copy['admin.staffLoginRequired']);
        } else {
          setError(reply.status === 429 ? copy['admin.staffTemporarilyLocked'] : fallback);
        }
        return;
      }
      if (step) {
        const data = await reply.json() as { csrf?: string; recovery_codes?: string[] };
        if (!data.csrf) throw new Error(fallback);
        setStep(undefined);
        if (data.recovery_codes?.length) setCodes(data.recovery_codes);
        else goToDashboard();
      } else {
        const data = await reply.json() as { next?: string; enrollment_secret?: string };
        if (data.next !== 'totp') throw new Error(fallback);
        setStep({ enrollment: data.enrollment_secret });
      }
    } catch {
      setError(fallback);
    } finally {
      setBusy(false);
    }
  }

  const labels = copy;
  return <main className="auth" lang={locale}><section className="card">
    {brand}
    <h1>{codes ? copy['admin.staffRecoveryTitle'] : step ? copy['admin.staffAuthenticator'] : copy['admin.signIn']}</h1>
    {codes ? <>
      <p className="muted">{copy['admin.staffRecoveryHint']}</p>
      <ul className="credential-list">{codes.map((code, index) => <li key={index}><code>{code}</code></li>)}</ul>
      <button type="button" className="button primary wide" onClick={() => {
        setCodes(undefined);
        goToDashboard();
      }}>{copy['admin.staffSaved']}</button>
    </> : <form key={step ? String(useRecovery) : 'login'} onSubmit={submit}>
      {!step ? <>
        <p className="muted">{labels['admin.staffOnly']}</p>
        <label htmlFor="staff-email">{copy['admin.staffEmail']}</label>
        <input id="staff-email" name="email" type="email" autoComplete="username" maxLength={254} required />
        <label htmlFor="staff-password">{copy['admin.staffPassword']}</label>
        <input id="staff-password" name="password" type="password" autoComplete="current-password" maxLength={512} required />
      </> : <>
        {step.enrollment && <>
          <p className="muted">{copy['admin.staffEnrollment']}</p>
          <p className="enrollment-key"><code>{step.enrollment}</code></p>
        </>}
        {useRecovery ? <>
          <label htmlFor="staff-recovery-code">{copy['admin.staffRecovery']}</label>
          <input id="staff-recovery-code" name="recovery_code" type="password" autoComplete="off" maxLength={300} required />
        </> : <>
          <label htmlFor="staff-authenticator-code">{labels['admin.staffAppCode']}</label>
          <input id="staff-authenticator-code" name="code" type="password" inputMode="numeric" autoComplete="one-time-code"
            placeholder={labels['admin.staffAppHint']} pattern="[0-9]{6}" maxLength={6} required />
        </>}
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="button primary wide" disabled={busy}>
          {step ? copy['admin.staffVerify'] : copy['admin.staffContinue']}
        </button>
        {step && <>
          {!step.enrollment && <button type="button" className="button" disabled={busy} onClick={() => {
            setUseRecovery(!useRecovery);
            setError('');
          }}>{copy[useRecovery ? 'admin.staffAuthenticatorSwitch' : 'admin.staffRecoverySwitch']}</button>}
          <button type="button" className="button" disabled={busy} onClick={startOver}>{copy['admin.staffRestart']}</button>
        </>}
      </div>
    </form>}
    {!codes && <p className="footnote">{labels['admin.staffSessionNote']}</p>}
  </section></main>;
}
