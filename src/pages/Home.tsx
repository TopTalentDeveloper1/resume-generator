import { FiStar } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'

export default function Home() {
  const { profile } = useAuth()

  if (profile && !profile.approved_status && profile.role !== 'admin') {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6 sm:py-20">
        <div className="ui-card max-w-md border-amber-400/30 bg-amber-500/10 px-8 py-10 text-center shadow-app-soft sm:px-10 sm:py-12">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200/90">Approval pending</p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-app-fg">Your account is awaiting approval</h2>
          <p className="mt-3 text-sm leading-relaxed text-amber-100/85">
            You can’t access the dashboard until an admin approves your account. Please check back soon.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6 sm:py-20">
      <div className="ui-card max-w-lg px-8 py-12 text-center sm:px-12 sm:py-16">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/35 to-cyan-500/15 text-indigo-100 ring-1 ring-app-accent/35">
          <FiStar className="text-2xl" />
        </div>
        <p className="mt-5 text-sm font-semibold text-app-accent-bright">Dashboard</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          <span className="bg-gradient-to-r from-indigo-200 via-sky-200 to-teal-200 bg-clip-text text-transparent">
            AI Resume Hub
          </span>
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-app-fg-muted">
          Your approved profile is ready for resume building.
        </p>
      </div>
    </div>
  )
}
