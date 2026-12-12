import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ticket, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/client';

export default function AuthPage({ initialMode = 'login' }) {
  // mode: 'login' | 'register' | 'forgot'
  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, verifyRegisterOtp } = useAuth();
  const navigate = useNavigate();

  function switchMode(nextMode) {
    setMode(nextMode);
    setStep('form');
    setOtp('');
    setPassword('');
    setConfirmPassword('');
    setError('');
    setInfo('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const loggedInUser = await login({ email, password });
        navigate(loggedInUser?.role === 'ADMIN' ? '/admin' : '/');
        return;
      }

      if (mode === 'register') {
        if (step === 'form') {
          if (password !== confirmPassword) {
            throw new Error('Password and confirm password do not match.');
          }
          const res = await authApi.sendRegisterOtp({
            name,
            email,
            password,
            confirmPassword,
          });
          setInfo(res.message);
          setStep('otp');
        } else {
          const createdUser = await verifyRegisterOtp({ email, otp });
          navigate(createdUser?.role === 'ADMIN' ? '/admin' : '/');
        }
        return;
      }

      if (mode === 'forgot') {
        if (step === 'form') {
          const res = await authApi.sendForgotPasswordOtp(email);
          setInfo(res.message);
          setStep('otp');
        } else {
          if (password !== confirmPassword) {
            throw new Error('New password and confirm password do not match.');
          }
          const res = await authApi.resetPassword({
            email,
            otp,
            newPassword: password,
            confirmPassword,
          });
          switchMode('login');
          setInfo(res.message);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4.5rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900/90 p-8 shadow-2xl shadow-black/50">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-lg shadow-violet-600/30">
            <Ticket className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {mode === 'login'
              ? 'Welcome back'
              : mode === 'register'
              ? step === 'otp'
                ? 'Verify your email'
                : 'Create your account'
              : step === 'otp'
              ? 'Set a new password'
              : 'Forgot password'}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {mode === 'login'
              ? 'Sign in to discover curated events and manage your passes.'
              : mode === 'register'
              ? step === 'otp'
                ? `Enter the 6-digit OTP sent to ${email}`
                : 'Join TicketBox to book concerts, movies, sports & more.'
              : step === 'otp'
              ? `Enter the 6-digit OTP sent to ${email} and choose a new password.`
              : 'Enter your registered email to receive a password reset OTP.'}
          </p>
        </div>

        {mode !== 'forgot' && step === 'form' && (
          <div className="mb-6 grid grid-cols-2 rounded-full bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-full py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-full py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Register
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {info && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && step === 'form' && (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          {step === 'form' && (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                Email
              </label>
              <input
                type={mode === 'login' ? 'text' : 'email'}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          {step === 'otp' && (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                6-Digit OTP
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-white placeholder-zinc-600 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          {((mode === 'login' && step === 'form') ||
            (mode === 'register' && step === 'form') ||
            (mode === 'forgot' && step === 'otp')) && (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                {mode === 'forgot' ? 'New Password' : 'Password'}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'login' ? 1 : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          {((mode === 'register' && step === 'form') ||
            (mode === 'forgot' && step === 'otp')) && (
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                {mode === 'forgot' ? 'Reconfirm New Password' : 'Confirm Password'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}

          {mode === 'login' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="text-xs font-semibold text-violet-400 transition hover:text-violet-300"
              >
                Forgot password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/20 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? step === 'otp'
                ? 'Verify OTP & Create Account'
                : 'Send Verification OTP'
              : step === 'otp'
              ? 'Reset Password'
              : 'Send Reset OTP'}
          </button>

          {(mode === 'forgot' || step === 'otp') && (
            <button
              type="button"
              onClick={() => {
                if (step === 'otp') {
                  setStep('form');
                  setOtp('');
                  setError('');
                  setInfo('');
                } else {
                  switchMode('login');
                }
              }}
              className="flex w-full items-center justify-center gap-1.5 py-1 text-xs font-semibold text-zinc-400 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{step === 'otp' ? 'Edit details / Resend' : 'Back to Login'}</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
