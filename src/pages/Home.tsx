import { useEffect, useMemo, useState } from 'react'
import { FiBarChart2, FiStar } from 'react-icons/fi'
import { FiExternalLink } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '@/lib/supabaseClient'
import { fetchAppliedJobsPage, fetchDashboardAppliedJobs, listProfilesForAdmin } from '@/lib/supabase/repositories'
import {
  APPLICATION_STATUS_OPTIONS,
  applicationStatusLabel,
  applicationStatusPillClass,
} from '@/lib/applicationStatus'
import type { Profile } from '@/types'
import { CustomSelect } from '@/shared/ui/CustomSelect'

type DashboardAppliedJobRow = {
  id: string
  profile_id: string
  folder_name: string
  status: string
  company_name?: string | null
  job_title?: string | null
  created_at?: string | null
  profiles?: {
    first_name?: string | null
    last_name?: string | null
    email?: string | null
  } | null
}

const formatCompactNumber = (value: number) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value)

const formatDateShort = (value?: string | null) => {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const toIsoDateOnly = (value: Date) => {
  const y = value.getUTCFullYear()
  const m = String(value.getUTCMonth() + 1).padStart(2, '0')
  const d = String(value.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const buildUserLabel = (row: DashboardAppliedJobRow) => {
  const name = [row.profiles?.first_name, row.profiles?.last_name].filter(Boolean).join(' ').trim()
  return name || (row.profiles?.email ?? '').trim() || 'User'
}

export default function Home() {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const [adminProfiles, setAdminProfiles] = useState<Profile[]>([])
  const [adminScopeProfileId, setAdminScopeProfileId] = useState('')
  const [loading, setLoading] = useState(true)
  const [totalCount, setTotalCount] = useState(0)
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({})
  const [recent, setRecent] = useState<DashboardAppliedJobRow[]>([])
  const [last30, setLast30] = useState<DashboardAppliedJobRow[]>([])
  const [error, setError] = useState<string | null>(null)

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

  useEffect(() => {
    if (!isAdmin || !profile?.id) return
    setAdminScopeProfileId((prev) => prev.trim() ? prev : profile.id)
  }, [isAdmin, profile?.id])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!profile) return
      setLoading(true)
      setError(null)

      const now = new Date()
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29, 0, 0, 0, 0))
      const createdFrom = toIsoDateOnly(start)
      const createdTo = toIsoDateOnly(now)

      const selection = adminScopeProfileId.trim()
      const isAllUsers = isAdmin && selection === '__all__'
      const effectiveIsAdmin = isAdmin && isAllUsers
      const effectiveProfileId = isAdmin && !isAllUsers ? (selection || profile.id) : profile.id

      const statusCountRequests = APPLICATION_STATUS_OPTIONS.map((opt) =>
        fetchAppliedJobsPage(supabase, {
          from: 0,
          to: 0,
          profileId: effectiveProfileId,
          isAdmin: effectiveIsAdmin,
          search: '',
          statusFilter: opt.id,
        }),
      )

      const [
        totalRes,
        recentRes,
        last30Res,
        ...statusRes
      ] = await Promise.all([
        fetchAppliedJobsPage(supabase, {
          from: 0,
          to: 0,
          profileId: effectiveProfileId,
          isAdmin: effectiveIsAdmin,
          search: '',
        }),
        fetchDashboardAppliedJobs(supabase, { profileId: effectiveProfileId, isAdmin: effectiveIsAdmin, limit: 5 }),
        fetchDashboardAppliedJobs(supabase, {
          profileId: effectiveProfileId,
          isAdmin: effectiveIsAdmin,
          limit: 500,
          createdFrom,
          createdTo,
        }),
        ...statusCountRequests,
      ])

      if (cancelled) return

      const firstError =
        totalRes.error ??
        recentRes.error ??
        last30Res.error ??
        statusRes.find((r) => r.error)?.error ??
        null
      if (firstError) {
        setError(firstError.message ?? 'Unable to load dashboard.')
      }

      setTotalCount(totalRes.count ?? 0)
      setRecent((recentRes.data as DashboardAppliedJobRow[]) ?? [])
      setLast30((last30Res.data as DashboardAppliedJobRow[]) ?? [])
      setStatusCounts(() => {
        const next: Record<string, number> = {}
        APPLICATION_STATUS_OPTIONS.forEach((opt, idx) => {
          next[opt.id] = statusRes[idx]?.count ?? 0
        })
        return next
      })
      setLoading(false)
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [adminScopeProfileId, isAdmin, profile])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!isAdmin) return
      const { data, error: fetchError } = await listProfilesForAdmin(supabase)
      if (cancelled) return
      if (fetchError) {
        setAdminProfiles([])
        return
      }
      setAdminProfiles((data as Profile[]) ?? [])
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  const dailySeries = useMemo(() => {
    const now = new Date()
    const days: Array<{ day: string; count: number }> = []
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i, 0, 0, 0, 0))
      days.push({ day: toIsoDateOnly(d), count: 0 })
    }

    const index = new Map(days.map((d, idx) => [d.day, idx]))
    for (const entry of last30) {
      if (!entry.created_at) continue
      const parsed = new Date(entry.created_at)
      if (Number.isNaN(parsed.getTime())) continue
      const day = toIsoDateOnly(new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 0, 0, 0, 0)))
      const idx = index.get(day)
      if (idx == null) continue
      days[idx].count += 1
    }

    const max = Math.max(1, ...days.map((d) => d.count))
    return { days, max }
  }, [last30])

  const chartMax = useMemo(() => {
    if (loading) return 1
    const max = dailySeries.max
    if (dailySeries.days.every((d) => d.count === 0)) return 5
    return max
  }, [dailySeries.days, dailySeries.max, loading])

  const adminScopeLabel = useMemo(() => {
    if (!isAdmin) return null
    const id = adminScopeProfileId.trim()
    if (id === '__all__') return 'All users'
    if (!id || id === profile?.id) return 'Me'
    const target = adminProfiles.find((p) => p.id === id)
    if (!target) return 'Selected user'
    const name = [target.first_name, target.last_name].filter(Boolean).join(' ').trim()
    return name || target.email || 'Selected user'
  }, [adminProfiles, adminScopeProfileId, isAdmin, profile?.id])

  const adminScopeOptions = useMemo(() => {
    if (!isAdmin) return []
    const options = [{ value: '__all__', label: 'All users' }]
    const self = profile
    if (self) {
      const selfName = [self.first_name, self.last_name].filter(Boolean).join(' ').trim()
      options.push({ value: self.id, label: `Me${selfName ? ` • ${selfName}` : ''}${self.email ? ` • ${self.email}` : ''}` })
    }
    for (const p of adminProfiles) {
      if (p.id === self?.id) continue
      const name = [p.first_name, p.last_name].filter(Boolean).join(' ').trim()
      options.push({ value: p.id, label: `${name || p.email || 'User'}${p.email ? ` • ${p.email}` : ''}` })
    }
    return options
  }, [adminProfiles, isAdmin, profile])

  const isAdminAllUsers = isAdmin && adminScopeProfileId.trim() === '__all__'

  return (
    <div className="ui-page">
      <header className="mb-6 sm:mb-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">
              {isAdmin ? 'Admin dashboard' : 'Dashboard'}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-app-fg sm:text-3xl">
              Welcome{profile?.first_name ? `, ${profile.first_name}` : ''}.
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-app-fg-muted">
              Track applications, statuses, and recent activity in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/40 px-3 py-1.5 text-xs font-semibold text-slate-200">
              <FiStar className="text-indigo-200" />
              AI Resume Hub
            </span>
          </div>
        </div>

        {isAdmin && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs font-semibold text-app-fg-muted">
              Viewing: <span className="text-app-fg">{adminScopeLabel}</span>
            </div>
            <div className="w-full sm:max-w-sm">
              <CustomSelect
                value={adminScopeProfileId}
                onChange={(value) => setAdminScopeProfileId(value)}
                options={adminScopeOptions}
              />
            </div>
          </div>
        )}
      </header>

      {error && (
        <div className="ui-card mb-6 border-rose-500/25 bg-rose-500/10 text-sm text-rose-100">
          {error}
        </div>
      )}

      <section className="grid gap-4 lg:grid-cols-3" aria-label="Key stats">
        <div className="ui-card relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.22),transparent_55%)]" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-app-fg-muted">Total jobs</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-app-fg">
                {loading ? '—' : formatCompactNumber(totalCount)}
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-200 ring-1 ring-indigo-400/25">
              <FiBarChart2 />
            </span>
          </div>
          <p className="relative mt-4 text-xs text-app-fg-muted">
            All saved applications{isAdminAllUsers ? ' (all users)' : ''}.
          </p>
        </div>

        <div className="ui-card lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Status breakdown</p>
              <h2 className="mt-1 text-lg font-semibold text-app-fg">All statuses</h2>
            </div>
            <span className="text-xs font-semibold text-app-fg-muted">{loading ? 'Loading…' : 'Updated'}</span>
          </div>

          <div className="mt-4 min-h-[5.25rem]">
            {loading ? (
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={`status-skel-${idx}`}
                    className="h-8 w-[9.25rem] rounded-full border border-white/10 bg-white/5 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {APPLICATION_STATUS_OPTIONS.map((opt) => {
                  const count = statusCounts[opt.id] ?? 0
                  return (
                    <span
                      key={opt.id}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${applicationStatusPillClass(
                        opt.id,
                      )}`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                        {count}
                      </span>
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-5" aria-label="Dashboard charts and activity">
        <div className="ui-card lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Daily applications</p>
              <h2 className="mt-1 text-lg font-semibold text-app-fg">Last 30 days</h2>
            </div>
            <span className="text-xs font-semibold text-app-fg-muted">{dailySeries.days.length} points</span>
          </div>

          <div className="mt-5">
            <div className="flex h-44 gap-3">
              <div className="flex w-12 flex-col justify-between pb-1 text-[11px] font-semibold tabular-nums text-app-fg-muted">
                {[4, 3, 2, 1, 0].map((step) => (
                  <div key={`y-${step}`} className="flex items-center justify-end gap-2">
                    <span>{Math.round((chartMax * step) / 4)}</span>
                  </div>
                ))}
                <span className="sr-only">Job count</span>
              </div>

              <div className="relative flex-1">
                <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-1">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div key={`grid-${idx}`} className="h-px w-full bg-white/5" />
                  ))}
                </div>

                <div className="relative flex h-40 items-end gap-1.5">
                  {loading
                    ? Array.from({ length: 30 }).map((_, idx) => (
                        <div key={`bar-skel-${idx}`} className="flex-1">
                          <div className="h-14 w-full rounded-full bg-white/5 ring-1 ring-white/5 animate-pulse" />
                        </div>
                      ))
                    : dailySeries.days.map((d) => {
                        const heightPx = d.count === 0 ? 2 : Math.max(6, Math.round((d.count / chartMax) * 160))
                        return (
                          <div key={d.day} className="group flex-1">
                            <div
                              className={`w-full rounded-full ring-1 ring-white/5 transition ${
                                d.count === 0
                                  ? 'bg-white/5'
                                  : 'bg-gradient-to-t from-indigo-500/15 via-indigo-400/35 to-sky-300/30 group-hover:from-indigo-500/25 group-hover:via-indigo-400/50 group-hover:to-sky-300/45'
                              }`}
                              style={{ height: `${heightPx}px` }}
                              title={`${d.day}: ${d.count}`}
                            />
                          </div>
                        )
                      })}
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-app-fg-muted">
              <span>{dailySeries.days[0]?.day}</span>
              <span>{dailySeries.days[dailySeries.days.length - 1]?.day}</span>
            </div>
          </div>
        </div>

        <div className="ui-card lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Recent applications</p>
              <h2 className="mt-1 text-lg font-semibold text-app-fg">Latest activity</h2>
            </div>
            <span className="text-xs font-semibold text-app-fg-muted">{loading ? 'Loading…' : `${recent.length} items`}</span>
          </div>

          <div className="mt-4 min-h-[15.5rem]">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={`recent-skel-${idx}`}
                    className="rounded-2xl border border-white/10 bg-white/5 p-3 animate-pulse"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="h-4 w-2/3 rounded bg-white/10" />
                        <div className="mt-2 h-3 w-1/2 rounded bg-white/10" />
                      </div>
                      <div className="h-8 w-20 rounded-full bg-white/10" />
                    </div>
                  </div>
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className="flex min-h-[15.5rem] items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-sm text-app-fg-muted">
                No applications yet.
              </div>
            ) : (
              <div className="divide-y divide-app-border-subtle/80">
                {recent.map((entry) => {
                const title = entry.job_title?.trim() || entry.folder_name?.trim() || 'Application'
                const company = entry.company_name?.trim() || 'Company'
                const showUser = isAdminAllUsers
                const userLabel = buildUserLabel(entry)
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-2xl px-2 py-3 transition hover:bg-white/5"
                  >
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <Link
                          to={`/applied-history/${entry.id}`}
                          className="truncate text-sm font-semibold text-app-fg transition hover:text-app-accent-bright"
                          title={title}
                        >
                          {title}
                        </Link>
                        <span
                          className={`shrink-0 inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${applicationStatusPillClass(
                            entry.status,
                          )}`}
                        >
                          {applicationStatusLabel(entry.status)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-app-fg-muted">
                        <span className="truncate">{company}</span>
                        <span className="text-app-fg-muted/60">•</span>
                        <span>Applied {formatDateShort(entry.created_at)}</span>
                        {showUser && (
                          <>
                            <span className="text-app-fg-muted/60">•</span>
                            <span className="truncate" title={userLabel}>
                              {userLabel}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <Link to={`/applied-history/${entry.id}`} className="ui-btn-ghost shrink-0 border-app-border-subtle py-1.5">
                      Details <FiExternalLink className="shrink-0" />
                    </Link>
                  </div>
                )
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
