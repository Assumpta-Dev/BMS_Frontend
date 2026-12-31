import { FormEvent, useState } from 'react';
import { useAuth } from '../auth';
import { api } from '../api';
import { ErrorText } from '../ui';

type View = 'login' | 'forgot' | 'reset';

export default function Landing() {
  const params = new URLSearchParams(location.search);
  const resetToken = params.get('token');
  const [view, setView] = useState<View>(resetToken ? 'reset' : 'login');

  if (view === 'forgot') return <ForgotForm onBack={() => setView('login')} />;
  if (view === 'reset') return <ResetForm token={resetToken || ''} onDone={() => setView('login')} />;
  return <LoginForm onForgot={() => setView('forgot')} />;
}

function LoginForm({ onForgot }: { onForgot: () => void }) {
  const { login } = useAuth();
  const [portal, setPortal] = useState<'staff' | 'admin'>('staff');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password, portal); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-5">
      <div className="w-full max-w-md">
        <h1 className="text-4xl font-semibold leading-tight tracking-tight">Welcome to your business management system</h1>
        <p className="mt-3 text-neutral-600">Orders, bookings, stock and daily reports in one simple place. Log in with the account you were given.</p>

        <div className="mt-8 flex gap-1 rounded-full bg-white/70 p-1 ring-1 ring-black/5" role="tablist">
          {([['staff', 'Staff login'], ['admin', 'System admin login']] as const).map(([k, label]) => (
            <button
              key={k} role="tab" aria-selected={portal === k}
              onClick={() => { setPortal(k); setError(''); }}
              className={`flex-1 rounded-full py-2.5 text-sm font-medium transition ${portal === k ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-black/5'}`}
            >{label}</button>
          ))}
        </div>

        <form onSubmit={submit} className="card mt-4 space-y-4">
          <div><label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><label className="label" htmlFor="pw">Password</label>
            <div className="relative">
              <input id="pw" className="input pr-10" type={showPw ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShowPw(p => !p)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700">
                {showPw
                  ? <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 4.411m0 0L21 21" /></svg>
                  : <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                }
              </button>
            </div>
          </div>
          <ErrorText text={error} />
          <button className="btn w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          <p className="text-center text-xs text-neutral-500">
            {portal === 'staff' ? 'Managers, reception and sales staff log in here.' : 'For the people who set up managers.'}
          </p>
          <p className="text-center text-xs">
            <button type="button" className="text-neutral-500 underline underline-offset-2 hover:text-neutral-800" onClick={onForgot}>Forgot password?</button>
          </p>
        </form>
      </div>
    </div>
  );
}

function ForgotForm({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await api('/auth/forgot-password', { method: 'POST', body: { email } }); setDone(true); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-5">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-semibold tracking-tight">Reset your password</h1>
        <p className="mt-2 text-neutral-600">Enter your email and we'll send you a reset link if an account exists.</p>
        {done ? (
          <div className="card mt-6 space-y-4">
            <p className="text-sm text-green-700">✓ If that email is registered, a reset link is on its way. Check your inbox.</p>
            <button className="btn-light w-full" onClick={onBack}>Back to login</button>
          </div>
        ) : (
          <form onSubmit={submit} className="card mt-6 space-y-4">
            <div><label className="label" htmlFor="fe">Email</label>
              <input id="fe" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <ErrorText text={error} />
            <button className="btn w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
            <p className="text-center text-xs"><button type="button" className="text-neutral-500 underline underline-offset-2 hover:text-neutral-800" onClick={onBack}>Back to login</button></p>
          </form>
        )}
      </div>
    </div>
  );
}

function ResetForm({ token, onDone }: { token: string; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError('Passwords do not match'); return; }
    setBusy(true); setError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (done) return (
    <div className="flex min-h-screen items-center justify-center p-5">
      <div className="card w-full max-w-md space-y-4">
        <p className="text-sm text-green-700">✓ Password updated successfully.</p>
        <button className="btn w-full" onClick={onDone}>Log in</button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center p-5">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-semibold tracking-tight">Choose a new password</h1>
        <form onSubmit={submit} className="card mt-6 space-y-4">
          <div><label className="label" htmlFor="np">New password</label>
            <input id="np" className="input" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <div><label className="label" htmlFor="cp">Confirm password</label>
            <input id="cp" className="input" type="password" required minLength={6} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
          <ErrorText text={error} />
          <button className="btn w-full" disabled={busy}>{busy ? 'Saving…' : 'Set new password'}</button>
        </form>
      </div>
    </div>
  );
}
