import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, Terminal, User } from 'lucide-react';
import toast from 'react-hot-toast';
import SamuraiEmblem from '../components/SamuraiEmblem';
import { useAuth } from '../context/AuthContext';

export default function PortalLoginPage({ portal = 'superadmin' }) {
  const { isAuthenticated, admin, login } = useAuth();
  const navigate = useNavigate();

  const isDev = portal === 'developer';
  const targetRoute = isDev ? '/developer' : '/super-admin';
  const allowedRoles = isDev ? ['developer'] : ['superadmin', 'developer'];

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isAuthenticated && allowedRoles.includes(admin?.role)) {
    return <Navigate to={targetRoute} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await login(username, password, portal);
      toast.success(
        isDev ? 'Developer Security Console unlocked.' : 'Super Admin Portal unlocked.'
      );
      navigate(targetRoute, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to sign in. Check your credentials.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-obsidian-950 px-4 py-10">
      <div
        className={`pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full blur-[120px] ${
          isDev ? 'bg-rose-500/10' : 'bg-gold-500/10'
        }`}
      />

      <div className="relative w-full max-w-md animate-fade-up">
        <div
          className={`samurai-card p-7 sm:p-10 ${
            isDev ? 'border-rose-500/30' : 'border-gold-500/30'
          }`}
        >
          <div className="flex flex-col items-center text-center">
            <SamuraiEmblem className="h-auto w-64 max-w-full" />
            <div
              className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                isDev
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                  : 'border-gold-500/35 bg-gold-500/10 text-gold-300'
              }`}
            >
              {isDev ? <Terminal className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              <span>{isDev ? 'Developer Restricted Access' : 'Super Admin Portal'}</span>
            </div>
          </div>

          <div className="my-6 h-px bg-gradient-to-r from-transparent via-zinc-700 to-transparent" />

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="samurai-label">
                {isDev ? 'Developer Username' : 'Super Admin Username'}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  required
                  placeholder="Enter username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="samurai-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="samurai-label">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="samurai-input pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors hover:text-zinc-300"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`mt-2 w-full py-3 ${isDev ? 'samurai-btn-danger' : 'samurai-btn-primary'}`}
            >
              <span>
                {submitting
                  ? 'Verifying...'
                  : isDev
                  ? 'Unlock Developer Console'
                  : 'Sign In as Super Admin'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
