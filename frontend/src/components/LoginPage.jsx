import React, { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import {
  Stethoscope,
  User,
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Sparkles,
  Phone,
  FileBadge,
  Calendar,
  CheckCircle2,
  Database,
  Eye,
  EyeOff
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import PearlLogo from './PearlLogo'

export default function LoginPage() {
  const { user, login, register, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Initial role from query param or default to patient
  const params = new URLSearchParams(location.search)
  const initialRole = params.get('role') === 'doctor' ? 'doctor' : 'patient'
  const redirectUrl = params.get('redirect') || ''
  const reason = params.get('reason') || ''
  const isRegisterParam = location.pathname === '/register' || params.get('mode') === 'register'

  const [role, setRole] = useState(initialRole)
  const [isRegister, setIsRegister] = useState(isRegisterParam)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const redirectTimerRef = React.useRef(null)

  const reasonMessages = {
    studio_auth: 'Authentication Required: Please sign in or create an account to launch the AI Radiograph Studio.',
    doctor_auth: 'Doctor Portal Access: Please log in with your clinical doctor credentials to view patient radiographs.',
    patient_auth: 'Patient Portal Access: Please log in to review your dental X-rays, doctor diagnosis, and treatment records.',
    auth_required: 'Please sign in or create an account to access this clinical portal.',
  }

  // Redirect already-authenticated users straight to their portal
  React.useEffect(() => {
    if (user && !loading) {
      const target = redirectUrl || (user.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard')
      navigate(target, { replace: true })
    }
  }, [user, loading, navigate, redirectUrl])

  // Keep Login / Register mode synchronized when route or query string changes
  React.useEffect(() => {
    const query = new URLSearchParams(location.search)
    setIsRegister(location.pathname === '/register' || query.get('mode') === 'register')
    if (query.get('role') === 'doctor' || query.get('role') === 'patient') {
      setRole(query.get('role'))
    }
    setError('')
  }, [location.pathname, location.search])

  React.useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current)
    }
  }, [])

  const [form, setForm] = useState({
    email: '',
    password: '',
    full_name: '',
    phone: '',
    license: '',
    invite_code: '',
    dob: ''
  })

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
  }

  const handleRoleChange = (newRole) => {
    setRole(newRole)
    setError('')
    setSuccessMsg('')
  }

  const handleDemoLogin = async (demoRole) => {
    setError('')
    try {
      if (demoRole === 'doctor') {
        setRole('doctor')
        await login('doctor@pearl.ai', 'doctor123', 'doctor')
        navigate(redirectUrl || '/doctor/dashboard')
      } else {
        setRole('patient')
        await login('patient@pearl.ai', 'patient123', 'patient')
        navigate(redirectUrl || '/patient/dashboard')
      }
    } catch (err) {
      setError(err.message || 'Demo login failed')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    try {
      if (isRegister) {
        if (!form.full_name || !form.email || !form.password) {
          setError('Please fill in all required fields.')
          return
        }
        if (form.password.length < 6) {
          setError('Password must be at least 6 characters long.')
          return
        }
        const extra_info = role === 'doctor'
          ? { license: form.license }
          : { dob: form.dob }

        await register({
          email: form.email,
          password: form.password,
          role: role,
          full_name: form.full_name,
          phone: form.phone,
          invite_code: form.invite_code,
          extra_info
        })

        setSuccessMsg('Account created successfully! Redirecting...')
        redirectTimerRef.current = setTimeout(() => {
          navigate(redirectUrl || (role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'))
        }, 800)
      } else {
        if (!form.email || !form.password) {
          setError('Please provide your email and password.')
          return
        }
        const loggedUser = await login(form.email, form.password, role)
        navigate(redirectUrl || (loggedUser.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'))
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please verify credentials.')
    }
  }

  return (
    <div className="relative min-h-[calc(100vh-140px)] flex items-center justify-center py-12 px-4">
      {/* Ambient background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[350px] bg-sky-300/20 blur-[130px] rounded-full pointer-events-none -z-10" />

      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-8 space-y-2">
          <Link to="/" className="inline-block mb-1">
            <PearlLogo className="h-10 text-slate-900 mx-auto" />
          </Link>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {isRegister ? 'Create Your Account' : 'Sign in to Healthcare Portal'}
          </h2>
          <p className="text-xs text-slate-500">
            Access secure AI radiograph records, diagnosis reports & dental charts
          </p>
        </div>

        {/* Portal Role Switcher Tabs */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-100 border border-slate-200 rounded-full mb-6 shadow-xs">
          <button
            type="button"
            onClick={() => handleRoleChange('patient')}
            className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-full transition ${
              role === 'patient'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <User size={15} className="text-emerald-500" />
            <span>Patient Portal</span>
          </button>
          <button
            type="button"
            onClick={() => handleRoleChange('doctor')}
            className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-full transition ${
              role === 'doctor'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Stethoscope size={15} className="text-sky-500" />
            <span>Doctor / Clinic</span>
          </button>
        </div>

        {/* Informative Gateway Reason Banner */}
        {reason && reasonMessages[reason] && (
          <div className="mb-6 rounded-2xl border border-sky-200 bg-sky-50/80 p-4 text-xs font-medium text-sky-900 flex items-start gap-2.5 shadow-sm">
            <AlertCircle size={18} className="text-sky-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">{reasonMessages[reason]}</div>
          </div>
        )}

        {/* Main Form Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl space-y-6">
          {/* Quick Demo Credentials Pill */}
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-sky-800 flex items-center gap-1.5">
                <Sparkles size={13} className="text-sky-500" />
                Quick Demo Access:
              </span>
              <span className="text-[10px] text-slate-500 font-medium">Enterprise EHR</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('patient')}
                className="py-1.5 px-3 text-[11px] font-semibold rounded-full border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-700 transition inline-flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                <User size={13} className="text-emerald-600" />
                <span>Login Patient</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin('doctor')}
                className="py-1.5 px-3 text-[11px] font-semibold rounded-full border border-sky-200 bg-white hover:bg-sky-50 text-sky-700 transition inline-flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                <Stethoscope size={13} className="text-sky-600" />
                <span>Login Doctor</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle size={15} className="shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CheckCircle2 size={15} className="shrink-0 text-emerald-500" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Legal Name *
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="full_name"
                    value={form.full_name}
                    onChange={handleChange}
                    placeholder={role === 'doctor' ? 'Dr. Sarah Mitchell, DDS' : 'Alex Johnson'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address *
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder={role === 'doctor' ? 'doctor@pearl.ai' : 'patient@pearl.ai'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password *
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition p-0.5"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {!isRegister && (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Forgot your password? Contact your clinic administrator or change it inside Profile Settings after sign-in.
                </p>
              )}
            </div>

            {isRegister && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+1 (555) 000-0000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                    />
                  </div>
                </div>

                {role === 'doctor' ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Dental License Number *
                      </label>
                      <div className="relative">
                        <FileBadge size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          name="license"
                          required
                          value={form.license}
                          onChange={handleChange}
                          placeholder="DEN-89421"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Clinic Provisioning Invite Code *
                      </label>
                      <div className="relative">
                        <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          name="invite_code"
                          required
                          value={form.invite_code}
                          onChange={handleChange}
                          placeholder="Enter clinic invite code"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Date of Birth
                    </label>
                    <div className="relative">
                      <Calendar size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="date"
                        name="dob"
                        value={form.dob}
                        onChange={handleChange}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-sky-500 py-3 text-xs font-semibold text-white shadow-md shadow-sky-500/20 hover:bg-sky-400 transition active:scale-95 disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : isRegister ? 'Complete Registration' : 'Sign In to Portal'}
            </button>
          </form>

          {/* Toggle Register vs Login */}
          <div className="pt-2 text-center text-xs text-slate-500 border-t border-slate-100">
            {isRegister ? (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate(`/login${location.search}`)}
                  className="font-semibold text-sky-600 hover:underline"
                >
                  Sign In
                </button>
              </span>
            ) : (
              <span>
                Need an account?{' '}
                <button
                  type="button"
                  onClick={() => navigate(`/register${location.search}`)}
                  className="font-semibold text-sky-600 hover:underline"
                >
                  Register as {role === 'doctor' ? 'Doctor' : 'Patient'}
                </button>
              </span>
            )}
          </div>
        </div>

        {/* Security / HIPAA badge */}
        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck size={14} className="text-emerald-500" />
          <span>256-Bit Encrypted EHR Storage • HIPAA Security Standard</span>
        </div>
      </div>
    </div>
  )
}
