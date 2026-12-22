import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldAlert,
  User,
  UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import SamuraiEmblem from '../components/SamuraiEmblem';
import api from '../api/client';

export default function RegisterPage() {
  const navigate = useNavigate();

  const [statusLoading, setStatusLoading] = useState(true);
  const [hasInitialAdmin, setHasInitialAdmin] = useState(true);
  const [publicEnabled, setPublicEnabled] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/auth/registration-status');
        setHasInitialAdmin(Boolean(data.hasInitialAdmin));
        setPublicEnabled(Boolean(data.publicRegistrationEnabled));
        if (!data.hasInitialAdmin) {
          setRole('superadmin');
        }
      } catch {
        setHasInitialAdmin(true);
        setPublicEnabled(false);
      } finally {
        setStatusLoading(false);
      }
    })();
  }, []);

  const canRegister = !hasInitialAdmin || publicEnabled;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!name.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Email / username is required.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        password,
        role: !hasInitialAdmin ? 'superadmin' : role,
      };
      const { data } = await api.post('/auth/register', payload);
      const msg = data.message || 'Account registered successfully.';
      setSuccessMsg(msg);
      toast.success(msg);
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Registration failed. Please check your details.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-obsidian-950 px-4 py-10">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-gold-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-gold-600/5 blur-[100px]" />

      <div className="relative w-full max-w-md animate-fade-up">
        <div className="samurai-card border-gold-500/25 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <SamuraiEmblem className="h-auto w-64 max-w-full" />
            <p className="mt-2 text-xs text-zinc-400">
              {!hasInitialAdmin
                ? 'Initial Super Admin Provisioning'
                : 'Temporary Account Registration'}
            </p>
          </div>

          <div className="my-5 h-px bg-gradient-to-r from-transparent via-gold-500/35 to-transparent" />

          {statusLoading ? (
            <div className="py-8 text-center text-xs text-zinc-400">
              Checking registration status...
            </div>
          ) : !canRegister ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-zinc-100">
                Public Registration Disabled
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400">
                Temporary public registration is currently turned off. Please contact your Super
                Admin to create an account, or sign in with an existing account.
              </p>
              <Link to="/login" className="samurai-btn-primary w-full py-2.5 text-xs">
                <span>Back to Login</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {errorMsg && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label className="samurai-label">Full Name</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    required
                    placeholder="Enter full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="samurai-input pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="samurai-label">Email / Username</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    required
                    placeholder="Enter email or username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="samurai-input pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="samurai-label">Role</label>
                {!hasInitialAdmin ? (
                  <input
                    type="text"
                    disabled
                    value="Super Admin (Initial Setup)"
                    className="samurai-input opacity-80"
                  />
                ) : (
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="samurai-input"
                  >
                    <option value="admin">Admin</option>
                    <option value="superadmin">Super Admin</option>
                    <option value="developer">Developer</option>
                    <option value="staff">Staff</option>
                  </select>
                )}
              </div>

              <div>
                <label className="samurai-label">Password (min 6 chars)</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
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

              <div>
                <label className="samurai-label">Confirm Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="samurai-input pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors hover:text-zinc-300"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="samurai-btn-primary mt-2 w-full py-3"
              >
                <UserPlus className="h-4 w-4" />
                <span>{submitting ? 'Creating Account...' : 'Register Account'}</span>
              </button>

              <p className="pt-2 text-center text-xs text-zinc-400">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-gold-400 hover:text-gold-300">
                  Sign In
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
