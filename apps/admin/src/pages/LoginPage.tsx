import React, { useState } from 'react';
import { Check, Copy, Droplets, ShieldCheck } from 'lucide-react';
import { loginSchema } from '@califnco/shared';
import { useAdminAuth } from '../hooks/useAdminAuth';

const DEMO_ADMIN_EMAIL = import.meta.env.VITE_DEMO_ADMIN_EMAIL || 'demo.admin@califnco.com';

export function LoginPage() {
  const { login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);

  const demoPassword = import.meta.env.VITE_DEMO_ADMIN_PASSWORD || '';
  const showDemoPassword =
    import.meta.env.VITE_ENABLE_DEMO_ACCESS === 'true' && Boolean(demoPassword);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid credentials');
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data.email, parsed.data.password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(DEMO_ADMIN_EMAIL);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
    setEmail(DEMO_ADMIN_EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  }

  async function handleCopyPassword() {
    if (!showDemoPassword) return;
    try {
      await navigator.clipboard.writeText(demoPassword);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
    setPassword(demoPassword);
    setCopiedPassword(true);
    setTimeout(() => setCopiedPassword(false), 2000);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-offwhite px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-navy flex items-center justify-center">
              <Droplets className="w-6 h-6 text-teal-400" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-extrabold text-navy">Califnco Admin</h1>
              <p className="text-xs text-slate-500">Authorized Personnel Only</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@califnco.com"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-mineral"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-mineral"
              />
            </div>

            {error ? (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-navy hover:bg-navy-light text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-teal-200 shadow-sm p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-mineral" />
            <h2 className="font-heading text-xs font-extrabold uppercase tracking-wider text-navy">
              DEMO ACCESS
            </h2>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Please enter these credentials to log in and explore the Califnco Admin Dashboard.
          </p>

          <div className="bg-offwhite rounded-lg p-3.5 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">Demo Email</div>
                <div className="text-xs font-mono font-bold text-navy truncate">{DEMO_ADMIN_EMAIL}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:border-teal-mineral text-xs font-semibold text-navy"
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5 text-teal-mineral" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedEmail ? 'Copied' : 'Copy Email'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">Demo Password</div>
                {showDemoPassword ? (
                  <div className="text-xs font-mono font-bold text-teal-mineral break-all">{demoPassword}</div>
                ) : (
                  <div className="text-xs text-slate-500">
                    Set <code className="font-mono text-[11px]">VITE_ENABLE_DEMO_ACCESS=true</code> &amp;{' '}
                    <code className="font-mono text-[11px]">VITE_DEMO_ADMIN_PASSWORD</code> in <code className="font-mono text-[11px]">.env.local</code>.
                  </div>
                )}
              </div>
              {showDemoPassword ? (
                <button
                  type="button"
                  onClick={handleCopyPassword}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:border-teal-mineral text-xs font-semibold text-navy"
                >
                  {copiedPassword ? <Check className="w-3.5 h-3.5 text-teal-mineral" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedPassword ? 'Copied' : 'Copy Password'}
                </button>
              ) : null}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Evaluation access uses the dedicated demo account and Firebase custom-claim verification.
          </p>
        </div>
      </div>
    </div>
  );
}
