import { useRef, useState } from 'react'
import {
  FiBriefcase,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiMapPin,
  FiPhone,
  FiRefreshCw,
  FiUser,
} from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function SignUp() {
  const { signUp, resendSignupConfirmation } = useAuth()
  const [form, setForm] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    roleTitle: '',
    location: '',
    email: '',
    password: '',
    confirmPassword: '',
    linkedinUrl: '',
    phoneNumber: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const signUpInFlightRef = useRef(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null)
  const [resendLoading, setResendLoading] = useState(false)

  const validateEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

  const validateLinkedIn = (value: string) => {
    if (!value) return true
    try {
      const url = new URL(value)
      return url.hostname.includes('linkedin.com')
    } catch {
      return false
    }
  }

  const validatePassword = (value: string) => {
    const lengthOk = value.length >= 8
    const upperOk = /[A-Z]/.test(value)
    const lowerOk = /[a-z]/.test(value)
    const numberOk = /\d/.test(value)
    const symbolOk = /[^A-Za-z0-9]/.test(value)
    return lengthOk && upperOk && lowerOk && numberOk && symbolOk
  }

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (signUpInFlightRef.current) return
    setLoading(true)
    setError(null)
    if (!validateEmail(form.email)) {
      const msg = 'Please enter a valid email address.'
      setError(msg)
      toast.error(msg)
      setLoading(false)
      return
    }
    if (!validatePassword(form.password)) {
      const msg = 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.'
      setError(msg)
      toast.error(msg)
      setLoading(false)
      return
    }
    if (form.password !== form.confirmPassword) {
      const msg = 'Passwords do not match.'
      setError(msg)
      toast.error(msg)
      setLoading(false)
      return
    }
    if (!validateLinkedIn(form.linkedinUrl)) {
      const msg = 'LinkedIn URL must be a valid linkedin.com link.'
      setError(msg)
      toast.error(msg)
      setLoading(false)
      return
    }
    if (!form.roleTitle.trim()) {
      const msg = 'Please enter your role.'
      setError(msg)
      toast.error(msg)
      setLoading(false)
      return
    }
    if (!form.location.trim()) {
      const msg = 'Please enter your location.'
      setError(msg)
      toast.error(msg)
      setLoading(false)
      return
    }
    signUpInFlightRef.current = true
    try {
      const result = await signUp({
        email: form.email,
        password: form.password,
        firstName: form.firstName,
        middleName: form.middleName || undefined,
        lastName: form.lastName,
        roleTitle: form.roleTitle,
        location: form.location,
        linkedinUrl: form.linkedinUrl || undefined,
        phoneNumber: form.phoneNumber || undefined,
      })
      if (!result.ok) {
        setError(result.message)
        toast.error(result.message)
        return
      }
      if (result.needsEmailConfirmation) {
        setPendingVerificationEmail(result.email)
        toast.success('Check your email to confirm your account.')
        return
      }
      toast.success('Account created. You are signed in.')
    } finally {
      signUpInFlightRef.current = false
      setLoading(false)
    }
  }

  const handleResendConfirmation = async () => {
    if (!pendingVerificationEmail) return
    setResendLoading(true)
    setError(null)
    const msg = await resendSignupConfirmation(pendingVerificationEmail)
    setResendLoading(false)
    if (msg) {
      setError(msg)
      toast.error(msg)
    } else {
      toast.success('Confirmation email sent again.')
    }
  }

  if (pendingVerificationEmail) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="w-full max-w-lg rounded-3xl border border-emerald-400/25 bg-slate-950/70 p-8 shadow-soft backdrop-blur">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
            <FiMail className="h-7 w-7" />
          </div>
          <p className="text-center text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300/90">
            Confirm your email
          </p>
          <h1 className="mt-3 text-center text-2xl font-semibold text-white">Almost there</h1>
          <p className="mt-3 text-center text-sm leading-relaxed text-slate-300">
            We sent a confirmation link to{' '}
            <span className="font-semibold text-white">{pendingVerificationEmail}</span>. Open it to
            verify your account, then sign in here. If you don&apos;t see the message, check spam or
            promotions.
          </p>
          <p className="mt-4 text-center text-xs text-slate-500">
            After you confirm, an admin still needs to approve your account before you can use the
            dashboard.
          </p>
          {error && <p className="mt-4 text-center text-xs text-red-400">{error}</p>}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={handleResendConfirmation}
              disabled={resendLoading}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-slate-900/60 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resendLoading ? (
                <>
                  <LoadingSpinner label="Resending" />
                  Sending…
                </>
              ) : (
                <>
                  <FiRefreshCw /> Resend email
                </>
              )}
            </button>
            <Link
              to="/signin"
              className="inline-flex items-center justify-center rounded-2xl bg-indigo-500/80 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-indigo-500"
            >
              Back to sign in
            </Link>
          </div>
          <button
            type="button"
            onClick={() => {
              setPendingVerificationEmail(null)
              setError(null)
            }}
            className="mt-6 w-full text-center text-xs text-slate-500 underline-offset-2 hover:text-slate-400 hover:underline"
          >
            Use a different email
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-2xl rounded-3xl border border-white/10 bg-slate-950/70 p-6 shadow-soft backdrop-blur">
        <div className="mb-5">
          <p className="text-xs font-semibold text-indigo-300">Get started</p>
          <h1 className="text-2xl font-semibold text-white">Create your account</h1>
          <p className="mt-2 text-xs text-slate-400">
            Admin approval is required before accessing the dashboard. If email confirmation is on in
            Supabase, you&apos;ll verify your email right after signing up.
          </p>
        </div>
        <form className="grid gap-3 md:grid-cols-2" onSubmit={handleSubmit}>
          <label className="text-xs font-medium text-slate-300">
            First name <span className="text-red-400">*</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiUser className="text-indigo-300" />
              <input
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
                placeholder="Jane"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
                required
              />
            </div>
          </label>
          <label className="text-xs font-medium text-slate-300">
            Middle name (optional)
            <input
              name="middleName"
              value={form.middleName}
              onChange={handleChange}
              placeholder="A."
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 focus:border-indigo-400 focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-slate-300">
            Last name <span className="text-red-400">*</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiUser className="text-indigo-300" />
              <input
                name="lastName"
                value={form.lastName}
                onChange={handleChange}
                placeholder="Doe"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
                required
              />
            </div>
          </label>
          <label className="text-xs font-medium text-slate-300">
            Role <span className="text-red-400">*</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiBriefcase className="text-indigo-300" />
              <input
                name="roleTitle"
                value={form.roleTitle}
                onChange={handleChange}
                placeholder="Frontend Developer"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
                required
              />
            </div>
          </label>
          <label className="text-xs font-medium text-slate-300">
            Location <span className="text-red-400">*</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiMapPin className="text-indigo-300" />
              <input
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="New York, NY"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
                required
              />
            </div>
          </label>
          <label className="text-xs font-medium text-slate-300">
            Phone number <span className="text-slate-400">(optional)</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiPhone className="text-indigo-300" />
              <input
                name="phoneNumber"
                value={form.phoneNumber}
                onChange={handleChange}
                placeholder="+1 555 0100"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
              />
            </div>
          </label>
          <label className="text-xs font-medium text-slate-300">
            LinkedIn URL <span className="text-slate-400">(optional)</span>
            <input
              type="url"
              name="linkedinUrl"
              value={form.linkedinUrl}
              onChange={handleChange}
              placeholder="https://www.linkedin.com/in/your-handle"
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 focus:border-indigo-400 focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-slate-300">
            Email <span className="text-red-400">*</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiMail className="text-indigo-300" />
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
                required
              />
            </div>
          </label>
          <label className="text-xs font-medium text-slate-300">
            Password <span className="text-red-400">*</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiLock className="text-indigo-300" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-slate-400 transition hover:text-white"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              Use 8+ characters with uppercase, lowercase, number, and symbol.
            </p>
          </label>
          <label className="text-xs font-medium text-slate-300">
            Confirm password <span className="text-red-400">*</span>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] focus-within:border-indigo-400">
              <FiLock className="text-indigo-300" />
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="••••••••"
                className="w-full bg-transparent text-[13px] text-slate-100 focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="text-slate-400 transition hover:text-white"
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>
          <div className="md:col-span-2">
            {error && <p className="text-xs text-red-500">{error}</p>}
            <button
              type="submit"
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-500/80 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:-translate-y-0.5 hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={loading}
            >
              {loading ? (
                <>
                  <LoadingSpinner label="Creating account" />
                  Creating account...
                </>
              ) : (
                'Create account'
              )}
            </button>
          </div>
        </form>
        <p className="mt-5 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/signin" className="font-semibold text-indigo-300">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
