import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ShieldCheck, Lock, Mail, ArrowRight, User, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/client.js';

const EMPTY_REGISTER = {
  name: '',
  email: '',
  password: '',
  role: 'RECEPTIONIST',
  specialization: '',
  department: '',
  licenseNumber: '',
  phone: '',
};

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regForm, setRegForm] = useState(EMPTY_REGISTER);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        name: regForm.name.trim(),
        email: regForm.email.trim(),
        password: regForm.password,
        role: regForm.role,
        ...(regForm.role === 'DOCTOR'
          ? {
              doctorProfile: {
                specialization: regForm.specialization.trim(),
                department: regForm.department.trim(),
                licenseNumber: regForm.licenseNumber.trim(),
                phone: regForm.phone.trim() || null,
              },
            }
          : {}),
      };
      await register(payload);
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to create account'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      {/* Left Hero Panel */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-700 via-brand-800 to-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
            <Activity className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">ClinOps Automation</h1>
            <p className="text-xs text-brand-200">Secure Healthcare Patient Management</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="text-3xl font-bold leading-tight">
            Centralized patient care, built with modern DevSecOps practices.
          </h2>
          <p className="text-sm leading-relaxed text-brand-100">
            Role-based access control, PostgreSQL-backed conflict-free appointment scheduling, versioned
            medical records, container orchestration, and real-time Prometheus &amp; Grafana observability.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            {[
              ['RBAC Security', 'Backend-enforced least privilege'],
              ['Audit History', 'Immutable record revisions'],
              ['Zero-PHI Metrics', 'Safe Prometheus monitoring'],
              ['Role Workspaces', 'Admin, Doctor & Receptionist'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl border border-white/15 bg-white/10 p-3.5">
                <div className="text-sm font-semibold">{title}</div>
                <div className="mt-1 text-xs text-brand-100">{desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-brand-200">
          <ShieldCheck className="h-4 w-4" />
          ClinOps Automation &middot; Clinical Operations Portal
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">ClinOps Automation</h1>
              <p className="text-xs text-slate-500">Patient Management System</p>
            </div>
          </div>

          <div className="card p-7 sm:p-8">
            <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-md py-2 transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-md py-2 transition ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {mode === 'login' ? (
              <>
                <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter your credentials to access your role-specific workspace.
                </p>

                {error && (
                  <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="email" className="label-text">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@hospital.org"
                        className="input-field pl-9"
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="password" className="label-text">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="input-field pl-9"
                        autoComplete="current-password"
                      />
                    </div>
                  </div>

                  <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                    {submitting ? 'Signing in...' : 'Sign In'}
                    {!submitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-bold text-slate-900">Create account</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Register as a Doctor or Receptionist to get started.
                </p>

                {error && (
                  <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleRegister} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="reg-name" className="label-text">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="reg-name"
                        type="text"
                        required
                        minLength={2}
                        value={regForm.name}
                        onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                        placeholder="Dr. Jane Doe"
                        className="input-field pl-9"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="label-text">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={regForm.email}
                        onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                        placeholder="you@hospital.org"
                        className="input-field pl-9"
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-password" className="label-text">
                      Password *
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        id="reg-password"
                        type="password"
                        required
                        minLength={8}
                        value={regForm.password}
                        onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                        placeholder="Min 8 chars, upper, lower & number"
                        className="input-field pl-9"
                        autoComplete="new-password"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-role" className="label-text">
                      Account Role *
                    </label>
                    <select
                      id="reg-role"
                      value={regForm.role}
                      onChange={(e) => setRegForm({ ...regForm, role: e.target.value })}
                      className="input-field"
                    >
                      <option value="RECEPTIONIST">Receptionist (Patients &amp; Appointments)</option>
                      <option value="DOCTOR">Doctor (Schedule &amp; Medical Records)</option>
                    </select>
                  </div>

                  {regForm.role === 'DOCTOR' && (
                    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                        <Stethoscope className="h-3.5 w-3.5" /> Doctor Profile
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="label-text">Specialization *</label>
                          <input
                            required
                            value={regForm.specialization}
                            onChange={(e) => setRegForm({ ...regForm, specialization: e.target.value })}
                            placeholder="Cardiology"
                            className="input-field"
                          />
                        </div>
                        <div>
                          <label className="label-text">Department *</label>
                          <input
                            required
                            value={regForm.department}
                            onChange={(e) => setRegForm({ ...regForm, department: e.target.value })}
                            placeholder="Internal Medicine"
                            className="input-field"
                          />
                        </div>
                        <div>
                          <label className="label-text">License Number *</label>
                          <input
                            required
                            value={regForm.licenseNumber}
                            onChange={(e) => setRegForm({ ...regForm, licenseNumber: e.target.value })}
                            placeholder="MED-10421"
                            className="input-field"
                          />
                        </div>
                        <div>
                          <label className="label-text">Phone</label>
                          <input
                            value={regForm.phone}
                            onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                            placeholder="+91-98000-00000"
                            className="input-field"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                    {submitting ? 'Creating account...' : 'Create Account'}
                    {!submitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
