import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Store,
  UserPlus,
  Zap,
} from 'lucide-react';
import { SHOPIQ_LOGO_DATA_URL } from '../constants/branding.ts';
import { apiRequest } from '../lib/api.ts';
import { COMPANY_ADDRESS, COMPANY_GSTIN } from '../shared/catalog.ts';
import type { UserSession } from '../types/shopiq.ts';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: UserSession) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('demo@shopiq.com');
  const [password, setPassword] = useState('demo123');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'Store Owner' | 'Cashier'>('Store Owner');
  const [profile, setProfile] = useState<'supermarket' | 'pharmacy' | 'textile'>('supermarket');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: UserSession }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await apiRequest<{ token: string; user: UserSession }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, role, profile }),
        });
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserSession }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail, password: demoPassword }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid lg:grid-cols-[1.05fr_.95fr] gap-5 items-stretch">
        {/* Left Hero Brand Panel */}
        <div className="grad text-white rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-2xl relative overflow-hidden">
          <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-7">
              <img
                src={SHOPIQ_LOGO_DATA_URL}
                alt="ShopiQ Billing Software"
                className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white/25 bg-white"
              />
              <div>
                <div className="font-extrabold text-xl tracking-tight">ShopiQ Billing</div>
                <div className="text-xs text-indigo-200 font-medium">
                  Smart GST POS, Inventory &amp; Retail Suite
                </div>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight mb-4">
              Fast GST Billing, POS &amp; Real-Time Inventory
            </h1>
            <p className="text-sm sm:text-base text-indigo-100/90 leading-relaxed mb-7">
              Complete retail operating system built for Indian supermarkets, pharmacies,
              textile showrooms, restaurants, and multi-branch distributors.
            </p>

            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3 bg-white/10 border border-white/15 rounded-2xl p-3.5">
                <Zap className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Instant GST POS &amp; 80mm Thermal Receipts</div>
                  <div className="text-xs text-indigo-100/80">
                    Barcode lookup, hold/recall bills, WhatsApp digital invoices, and Tax Invoice printouts.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 bg-white/10 border border-white/15 rounded-2xl p-3.5">
                <Store className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">25 Business Domains Ready Out of the Box</div>
                  <div className="text-xs text-indigo-100/80">
                    Switch seamlessly across Grocery, Pharmacy, Textile, Jewellery, Hardware, and more.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 bg-white/10 border border-white/15 rounded-2xl p-3.5">
                <CheckCircle2 className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">PostgreSQL Persistence &amp; Live WebSocket Sync</div>
                  <div className="text-xs text-indigo-100/80">
                    Transactional stock deductions, customer credit ledgers, and live multi-terminal updates.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-200">
            <span>GSTIN: {COMPANY_GSTIN}</span>
            <span className="truncate">{COMPANY_ADDRESS}</span>
          </div>
        </div>

        {/* Right Authentication Card */}
        <div className="glass rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2.5 text-sm font-bold rounded-xl transition ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 py-2.5 text-sm font-bold rounded-xl transition flex items-center justify-center gap-1.5 ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Create Account
              </button>
            </div>

            <div className="mb-5">
              <h2 className="text-2xl font-extrabold text-slate-900">
                {mode === 'login' ? 'Welcome back to ShopiQ' : 'Create your ShopiQ store'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {mode === 'login'
                  ? 'Sign in with your account or launch a one-click demo terminal below.'
                  : 'Register a store owner or cashier account persisted in PostgreSQL.'}
              </p>
            </div>

            {error && (
              <div className="mb-4 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Karthik Subramanian"
                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="demo@shopiq.com"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-11 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-700"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Account Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'Store Owner' | 'Cashier')}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Store Owner">Store Owner</option>
                      <option value="Cashier">Cashier</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Default Store Profile
                    </label>
                    <select
                      value={profile}
                      onChange={(e) =>
                        setProfile(e.target.value as 'supermarket' | 'pharmacy' | 'textile')
                      }
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="supermarket">Supermarket</option>
                      <option value="pharmacy">Pharmacy</option>
                      <option value="textile">Textile / Fancy</option>
                    </select>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full grad2 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-indigo-500/25 hover:opacity-95 transition disabled:opacity-60"
              >
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Sign In to Workspace'
                    : 'Create Account & Launch'}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              One-Click Demo Access
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('demo@shopiq.com', 'demo123')}
                className="text-left p-3 rounded-2xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-indigo-700">Store Owner</span>
                  <Store className="w-3.5 h-3.5 text-indigo-600" />
                </div>
                <div className="text-xs text-slate-600 font-mono mt-0.5">demo@shopiq.com</div>
                <div className="text-[11px] text-slate-400">Pass: demo123</div>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => quickLogin('admin@shopiq.com', 'admin123')}
                className="text-left p-3 rounded-2xl border border-slate-200 bg-white hover:border-purple-400 hover:bg-purple-50/40 transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-purple-700">Super Admin</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                </div>
                <div className="text-xs text-slate-600 font-mono mt-0.5">admin@shopiq.com</div>
                <div className="text-[11px] text-slate-400">Pass: admin123</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
