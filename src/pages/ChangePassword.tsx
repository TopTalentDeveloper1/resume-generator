import { useState } from 'react'
import { FiEye, FiEyeOff, FiLock } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import LoadingSpinner from '@/shared/ui/LoadingSpinner'
import toast from 'react-hot-toast'

export default function ChangePassword() {
  const { changePassword } = useAuth()
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)

  const validatePassword = (value: string) => {
    const lengthOk = value.length >= 8
    const upperOk = /[A-Z]/.test(value)
    const lowerOk = /[a-z]/.test(value)
    const numberOk = /\d/.test(value)
    const symbolOk = /[^A-Za-z0-9]/.test(value)
    return lengthOk && upperOk && lowerOk && numberOk && symbolOk
  }

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!form.currentPassword) {
      const msg = 'Please enter your current password.'
      toast.error(msg)
      return
    }

    if (!validatePassword(form.newPassword)) {
      const msg = 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.'
      toast.error(msg)
      return
    }

    if (form.newPassword !== form.confirmPassword) {
      const msg = 'Passwords do not match.'
      toast.error(msg)
      return
    }

    setLoading(true)
    const message = await changePassword(form.currentPassword, form.newPassword)
    if (message) {
      toast.error(message)
      setLoading(false)
      return
    }

    const successMsg = 'Password updated. Use the new password next time you sign in.'
    toast.success(successMsg)
    setForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    setLoading(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="ui-card w-full max-w-lg">
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Security</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-app-fg">Change your password</h1>
          <p className="mt-2 text-sm leading-relaxed text-app-fg-muted">
            Enter your current password to confirm it’s you. Then set a strong new password.
          </p>
        </div>
        <form className="space-y-3" onSubmit={handleSubmit}>
          <label className="text-xs font-medium text-app-fg-muted">
            Current password <span className="text-red-400">*</span>
            <div className="ui-input-wrap mt-2 px-4 py-2.5 text-[13px]">
              <FiLock className="text-app-accent" />
              <input
                type={showCurrent ? 'text' : 'password'}
                name="currentPassword"
                value={form.currentPassword}
                onChange={handleChange}
                placeholder="Enter current password"
                className="w-full bg-transparent text-[13px] text-app-fg focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                className="text-app-fg-muted transition hover:text-app-fg"
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
              >
                {showCurrent ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>
          <label className="text-xs font-medium text-app-fg-muted">
            New password <span className="text-red-400">*</span>
            <div className="ui-input-wrap mt-2 px-4 py-2.5 text-[13px]">
              <FiLock className="text-app-accent" />
              <input
                type={showNew ? 'text' : 'password'}
                name="newPassword"
                value={form.newPassword}
                onChange={handleChange}
                placeholder="Create a strong password"
                className="w-full bg-transparent text-[13px] text-app-fg focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                className="text-app-fg-muted transition hover:text-app-fg"
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
              >
                {showNew ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-app-fg-muted">
              Use 8+ characters with uppercase, lowercase, number, and symbol.
            </p>
          </label>
          <label className="text-xs font-medium text-app-fg-muted">
            Confirm new password <span className="text-red-400">*</span>
            <div className="ui-input-wrap mt-2 px-4 py-2.5 text-[13px]">
              <FiLock className="text-app-accent" />
              <input
                type={showConfirm ? 'text' : 'password'}
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Repeat the new password"
                className="w-full bg-transparent text-[13px] text-app-fg focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="text-app-fg-muted transition hover:text-app-fg"
                aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
              >
                {showConfirm ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <button
              type="submit"
              disabled={loading}
              className="ui-btn-primary min-w-[180px] rounded-2xl px-6 py-2.5 text-sm hover:-translate-y-0.5"
            >
              {loading ? (
                <>
                  <LoadingSpinner label="Updating password" />
                  Updating...
                </>
              ) : (
                'Update password'
              )}
            </button>
            <Link
              to="/profile"
              className="inline-flex items-center justify-center rounded-2xl px-4 py-2.5 text-sm font-semibold text-app-accent-bright transition hover:bg-app-elevated hover:text-app-fg"
            >
              Back to profile
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
