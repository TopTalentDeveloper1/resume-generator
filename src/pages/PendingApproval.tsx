import { useState } from 'react'
import { FiClock } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'
import LoadingSpinner from '@/shared/ui/LoadingSpinner'

export default function PendingApproval() {
  const { profile, refreshProfile } = useAuth()
  const [loading, setLoading] = useState(false)

  const handleRefresh = async () => {
    setLoading(true)
    await refreshProfile()
    setLoading(false)
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6 sm:py-20">
      <div className="ui-card max-w-xl px-8 py-10 text-center sm:px-10 sm:py-12">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-100 ring-1 ring-amber-400/35">
          <FiClock className="text-2xl" />
        </div>
        <p className="text-sm font-semibold text-amber-200/95">Approval pending</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-app-fg sm:text-3xl">
          Hang tight, {profile?.first_name}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-app-fg-muted">
          An admin needs to approve your account before you can access the dashboard. We&apos;ll notify you as soon as
          it happens.
        </p>
        <button
          type="button"
          onClick={handleRefresh}
          className="ui-btn-ghost mt-6 px-5 py-2 text-sm disabled:pointer-events-none disabled:opacity-60"
          disabled={loading}
        >
          {loading ? (
            <>
              <LoadingSpinner label="Checking status" />
              Checking status…
            </>
          ) : (
            'Refresh status'
          )}
        </button>
      </div>
    </div>
  )
}
