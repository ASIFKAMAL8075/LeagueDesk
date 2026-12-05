import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Database, Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { TournamentLogo } from '@/components/ui/TournamentLogo';

export const AdminLoginPage: React.FC = () => {
  const { signInWithAdminPin, pinStatusError } = useAuth();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || pin.length !== 4) return;
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    try {
      const res = await signInWithAdminPin(pin);
      if (res.error) setError(res.error);
      else setPin('');
    } catch {
      setError('Admin authentication is temporarily unavailable.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B10] flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-[#9CA3AF] hover:text-[#B7F34A]"
        >
          <ArrowLeft className="w-4 h-4" /> BACK TO PUBLIC PORTAL
        </Link>

        <div className="kpl-panel p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3.5">
            <TournamentLogo size="md" />
            <div>
              <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-white">
                ADMIN ACCESS
              </h1>
              <div className="text-xs font-display font-bold uppercase tracking-widest text-[#B7F34A]">
                TOURNAMENT MANAGEMENT
              </div>
            </div>
          </div>

          {!isSupabaseConfigured ? (
            <div className="p-4 rounded bg-[#111722] border border-[#B7F34A]/40 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-display font-bold uppercase text-[#B7F34A]">
                <Database className="w-4 h-4" /> SUPABASE NOT CONFIGURED
              </div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Set <code className="text-white">VITE_SUPABASE_URL</code> and{' '}
                <code className="text-white">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="text-white">.env</code>, configure the server-side admin secrets,
                and deploy the admin PIN migration and function. See{' '}
                <code className="text-[#B7F34A]">SUPABASE_SETUP.md</code>.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="p-3 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]"
                >
                  {error}
                </div>
              )}
              {!error && pinStatusError && (
                <div
                  role="alert"
                  className="p-3 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs text-[#EF4444]"
                >
                  {pinStatusError}
                </div>
              )}

              <div>
                <label htmlFor="admin-pin" className="kpl-label">
                  ENTER ADMIN PIN
                </label>
                <div className="relative">
                  <input
                    id="admin-pin"
                    type={showPin ? 'text' : 'password'}
                    required
                    minLength={4}
                    maxLength={4}
                    pattern="[0-9]{4}"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="kpl-input pr-12 text-center tracking-[0.5em]"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    aria-label="Enter 4-digit admin PIN"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((visible) => !visible)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#9CA3AF] hover:text-[#B7F34A]"
                    aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || pin.length !== 4}
                className="kpl-btn-primary w-full mt-2"
              >
                <Lock className="w-4 h-4" />
                {submitting ? 'VERIFYING...' : 'UNLOCK DASHBOARD'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
