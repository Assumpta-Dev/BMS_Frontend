import { FormEvent, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';
import { ErrorText } from '../ui';

type View = 'login' | 'forgot' | 'reset';

export default function Landing() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname === '/staff/admin';
  const params = new URLSearchParams(location.search);
  const resetToken = params.get('token');
  const [view, setView] = useState<View>(resetToken ? 'reset' : 'login');

  if (view === 'forgot') return <ForgotForm onBack={() => setView('login')} />;
  if (view === 'reset') return <ResetForm token={resetToken || ''} onDone={() => setView('login')} />;
  return <LoginForm portal={isAdminRoute ? 'admin' : 'staff'} onForgot={() => setView('forgot')} />;
}

function LeftGrowthDecor() {
  return (
    <div className="hidden lg:flex flex-col items-center justify-center select-none pointer-events-none">
      <svg viewBox="0 0 240 240" className="w-72 h-72 float-slow drop-shadow-sm">
        <defs>
          <linearGradient id="stairGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#14171c" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <rect x="18" y="182" width="42" height="40" rx="8" fill="#14171c" opacity="0.16" />
        <rect x="68" y="144" width="42" height="78" rx="8" fill="#14171c" opacity="0.32" />
        <rect x="118" y="102" width="42" height="120" rx="8" fill="url(#stairGrad)" opacity="0.72" />
        <rect x="168" y="54" width="42" height="168" rx="8" fill="url(#stairGrad)" />
        <path d="M26 160 L82 122 L134 82 L192 26" fill="none" stroke="#6366f1" strokeWidth="4" strokeLinecap="round" />
        <path d="M174 24 L194 24 L194 44" fill="none" stroke="#6366f1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="192" cy="26" r="6" fill="#10b981" />
      </svg>
    </div>
  );
}

function RightCurrencyDecor() {
  return (
    <div className="hidden lg:flex flex-col items-center justify-center select-none pointer-events-none">
      <svg viewBox="0 0 240 240" className="w-72 h-72 float-reverse drop-shadow-sm">
        {/* Stacked coins */}
        <ellipse cx="76" cy="196" rx="40" ry="13" fill="#4f46e5" opacity="0.85" />
        <path d="M36 178 v18 a40 13 0 0 0 80 0 v-18" fill="#6366f1" />
        <ellipse cx="76" cy="178" rx="40" ry="13" fill="#818cf8" />
        <path d="M36 160 v18 a40 13 0 0 0 80 0 v-18" fill="#6366f1" />
        <ellipse cx="76" cy="160" rx="40" ry="13" fill="#a5b4fc" />

        {/* Dollar coin */}
        <circle cx="164" cy="142" r="38" fill="#10b981" opacity="0.14" />
        <circle cx="164" cy="142" r="29" fill="#10b981" />
        <text x="164" y="152" textAnchor="middle" fontSize="30" fontWeight="bold" fill="#fff">$</text>

        {/* Euro coin */}
        <circle cx="94" cy="82" r="34" fill="#14171c" opacity="0.1" />
        <circle cx="94" cy="82" r="25" fill="#14171c" />
        <text x="94" y="91" textAnchor="middle" fontSize="26" fontWeight="bold" fill="#fff">€</text>

        {/* Banknote */}
        <rect x="130" y="38" width="80" height="44" rx="8" fill="#14171c" transform="rotate(-10 170 60)" />
        <text x="170" y="67" textAnchor="middle" fontSize="19" fontWeight="bold" fill="#a5b4fc" transform="rotate(-10 170 60)">$ €</text>
      </svg>
    </div>
  );
}

const HEADLINE = 'Welcome to your business management system';

function LoginForm({ portal, onForgot }: { portal: 'staff' | 'admin'; onForgot: () => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [typedCount, setTypedCount] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (typedCount < HEADLINE.length) {
      timer = setTimeout(() => setTypedCount((c) => c + 1), 65);
    } else {
      timer = setTimeout(() => setTypedCount(0), 2000);
    }
    return () => clearTimeout(timer);
  }, [typedCount]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password, portal); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-4">
      <div className="grid w-full max-w-6xl items-center gap-6 lg:grid-cols-[1fr_minmax(0,440px)_1fr]">
        <LeftGrowthDecor />

        <div className="w-full max-w-md mx-auto">
          <h1 className="min-h-[6.5rem] text-center text-4xl font-semibold leading-[1.15] tracking-tight text-neutral-900 sm:text-5xl">
            {HEADLINE.slice(0, typedCount)}
            <span className="ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-1 animate-pulse bg-neutral-900" />
          </h1>

          <p className="mt-2 text-center text-sm leading-snug text-neutral-600">
            <span className="font-semibold text-neutral-800">Orders, bookings, stock &amp; daily reports</span> in one unified workspace. Sign in with the account assigned to you.
          </p>

          <form onSubmit={submit} className="card mt-4 space-y-3.5">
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
            <button className="btn w-full" disabled={busy}>{busy ? 'Logging in…' : portal === 'admin' ? 'Admin log in' : 'Log in'}</button>
            <p className="text-center text-xs text-neutral-500">
              {portal === 'admin'
                ? 'System administrator portal.'
                : 'Managers, reception, services, kitchen & store staff.'}
            </p>
            <p className="text-center text-xs">
              <button type="button" className="text-neutral-500 underline underline-offset-2 hover:text-neutral-800" onClick={onForgot}>Forgot password?</button>
            </p>
          </form>
        </div>

        <RightCurrencyDecor />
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
