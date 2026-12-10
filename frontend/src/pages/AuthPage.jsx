import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, User, Building2, ArrowRight, Sparkles, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { isAuthenticated, loading, login, register } = useAuth();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const fillDemoAccount = () => {
    setMode('login');
    setEmail('admin@nexuscore.io');
    setPassword('Password123!');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({
          fullName,
          email,
          password,
          workspaceName: workspaceName || `${fullName} Workspace`,
        });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Check backend connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-nexus-bg text-nexus-text flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-nexus-accent/15 border border-nexus-accent/35 flex items-center justify-center text-nexus-accent mb-3 shadow-lg">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">NEXUS CORE</h1>
          <p className="text-xs text-nexus-muted mt-1">
            Enterprise Intelligence &amp; Control Plane
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-nexus-card border border-nexus-border rounded-2xl p-6 shadow-xl">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-nexus-bg border border-nexus-border mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'login'
                  ? 'bg-nexus-accent text-white shadow'
                  : 'text-nexus-muted hover:text-nexus-text'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'register'
                  ? 'bg-nexus-accent text-white shadow'
                  : 'text-nexus-muted hover:text-nexus-text'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-nexus-muted mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-nexus-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nexus Architect"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-nexus-bg border border-nexus-border text-sm text-nexus-text placeholder:text-nexus-muted/60 focus:outline-none focus:border-nexus-accent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-nexus-muted mb-1.5">
                    Workspace Name
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-nexus-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="NEXUS HQ"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-nexus-bg border border-nexus-border text-sm text-nexus-text placeholder:text-nexus-muted/60 focus:outline-none focus:border-nexus-accent"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-nexus-muted mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-nexus-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@nexuscore.io"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-nexus-bg border border-nexus-border text-sm text-nexus-text placeholder:text-nexus-muted/60 focus:outline-none focus:border-nexus-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-nexus-muted mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-nexus-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-nexus-bg border border-nexus-border text-sm text-nexus-text placeholder:text-nexus-muted/60 focus:outline-none focus:border-nexus-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-nexus-muted hover:text-nexus-text"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-nexus-accent hover:opacity-95 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>
                {submitting
                  ? mode === 'login'
                    ? 'Authenticating...'
                    : 'Provisioning Workspace...'
                  : mode === 'login'
                  ? 'Sign In to Workspace'
                  : 'Create Enterprise Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Test Fill */}
          <div className="mt-5 pt-4 border-t border-nexus-border flex items-center justify-between gap-2">
            <span className="text-[11px] text-nexus-muted">
              Neon PostgreSQL Auth Active
            </span>
            <button
              type="button"
              onClick={fillDemoAccount}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-nexus-accent hover:underline cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Fill Admin Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
