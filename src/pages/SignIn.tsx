import { useState } from 'react'
import { FiEye, FiEyeOff, FiLock, FiMail } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import LoadingSpinner from '@/shared/ui/LoadingSpinner'
import toast from 'react-hot-toast'

export default function SignIn() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    const message = await signIn(email, password)
    if (message) {
      toast.error(message)
    }
    setLoading(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="ui-card w-full max-w-md">
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Welcome back</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-app-fg">Sign in</h1>
          <p className="mt-2 text-sm leading-relaxed text-app-fg-muted">
            Access your profile workspace and keep your resume details fresh. If you just registered,
            confirm the email from Supabase first.
          </p>
        </div>
        <form className="space-y-3" onSubmit={handleSubmit}>
          <label className="block text-xs font-medium text-app-fg-muted">
            Email <span className="text-red-400">*</span>
            <div className="ui-input-wrap mt-2 px-4 py-2.5 text-[13px]">
              <FiMail className="text-app-accent" />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent text-[13px] text-app-fg focus:outline-none"
                required
              />
            </div>
          </label>
          <label className="block text-xs font-medium text-app-fg-muted">
            Password <span className="text-red-400">*</span>
            <div className="ui-input-wrap mt-2 px-4 py-2.5 text-[13px]">
              <FiLock className="text-app-accent" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                className="w-full bg-transparent text-[13px] text-app-fg focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-app-fg-muted transition hover:text-app-fg"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>
          <button
            type="submit"
            className="ui-btn-primary w-full rounded-2xl py-2.5 text-sm hover:-translate-y-0.5"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoadingSpinner label="Signing in" />
                Signing in...
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-app-fg-muted">
          New here?{' '}
          <Link to="/signup" className="font-semibold text-app-accent-bright hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  )
}
