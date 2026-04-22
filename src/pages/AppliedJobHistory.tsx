import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiCalendar, FiExternalLink, FiFileText, FiFilter, FiSearch, FiTrash2, FiUser } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { deleteAppliedJob, fetchAppliedJobsPage } from '../lib/supabase/repositories'
import { useAuth } from '../hooks/useAuth'
import type { AppliedJob } from '../types'
import {
  APPLICATION_STATUS_OPTIONS,
  applicationStatusLabel,
  applicationStatusPillClass,
} from '../lib/applicationStatus'
import { CustomSelect } from '@/shared/ui/CustomSelect'
import { Skeleton, SkeletonLine, SkeletonText } from '@/shared/ui/Skeleton'
import toast from 'react-hot-toast'

type AppliedJobRow = AppliedJob & {
  profiles?: {
    first_name?: string | null
    last_name?: string | null
    email?: string | null
  } | null
}

const truncateFileName = (value: string, max = 48) =>
  value.length > max ? `${value.slice(0, max).trim()}…` : value

const formatDate = (value?: string | null) => {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function AppliedJobHistory() {
  const { profile } = useAuth()
  const [entries, setEntries] = useState<AppliedJobRow[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [createdFrom, setCreatedFrom] = useState('')
  const [createdTo, setCreatedTo] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null)
  const [deleteConfirmEntry, setDeleteConfirmEntry] = useState<AppliedJobRow | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [totalCount, setTotalCount] = useState(0)

  const statusSelectOptions = useMemo(
    () => [
      { value: '', label: 'All statuses' },
      ...APPLICATION_STATUS_OPTIONS.map((o) => ({ value: o.id, label: o.label })),
    ],
    [],
  )

  const pageSizeSelectOptions = useMemo(
    () => [10, 25, 50, 100].map((size) => ({ value: String(size), label: String(size) })),
    [],
  )

  const fetchEntries = useCallback(async () => {
    setLoading(true)
    const from = (page - 1) * pageSize
    const to = from + pageSize - 1
    const term = search.trim()
    const { data, error: fetchError, count } = await fetchAppliedJobsPage(supabase, {
      from,
      to,
      profileId: profile?.id,
      isAdmin: profile?.role === 'admin',
      search: term,
      statusFilter: statusFilter.trim() || null,
      createdFrom: createdFrom.trim() || null,
      createdTo: createdTo.trim() || null,
    })
    if (fetchError) {
      toast.error(fetchError.message)
      setEntries([])
    } else {
      const nextTotalPages = Math.max(1, Math.ceil((count ?? 0) / pageSize))
      if (page > nextTotalPages) {
        setPage(nextTotalPages)
        setEntries([])
        setTotalCount(count ?? 0)
        setLoading(false)
        return
      }
      setEntries((data as AppliedJobRow[]) ?? [])
      setTotalCount(count ?? 0)
    }
    setLoading(false)
  }, [createdFrom, createdTo, page, pageSize, profile?.id, profile?.role, search, statusFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEntries()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchEntries])

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value)
    setPage(1)
  }

  const handlePageSizeChange = (value: string) => {
    const next = Number(value)
    if (!Number.isFinite(next) || next <= 0) return
    setPageSize(next)
    setPage(1)
  }

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value)
    setPage(1)
  }

  const handleDeleteEntry = async (entry: AppliedJobRow) => {
    if (!entry?.id) return
    if (!profile?.id && profile?.role !== 'admin') {
      toast.error('You must be signed in to delete an entry.')
      return
    }

    setDeleteBusyId(entry.id)
    const { error: deleteError } = await deleteAppliedJob(supabase, entry.id, {
      profileId: profile?.id,
      isAdmin: profile?.role === 'admin',
    })
    if (deleteError) {
      toast.error(deleteError.message)
      setDeleteBusyId(null)
      return
    }
    toast.success('Deleted.')
    await fetchEntries()
    setDeleteBusyId(null)
  }

  return (
    <div className="ui-page">
      {deleteConfirmEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Delete application?"
        >
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-950/95 p-5 shadow-[0_28px_80px_-48px_rgba(0,0,0,0.95)]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Confirm</p>
                <h2 className="mt-1 text-lg font-semibold text-app-fg">Delete application?</h2>
                <p className="mt-2 text-sm leading-relaxed text-app-fg-muted">
                  This will permanently remove{' '}
                  <span className="font-semibold text-app-fg">
                    {deleteConfirmEntry.folder_name?.trim() ||
                      deleteConfirmEntry.job_title?.trim() ||
                      'this application'}
                  </span>
                  . This cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteConfirmEntry(null)}
                disabled={deleteBusyId === deleteConfirmEntry.id}
                className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Close
              </button>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteConfirmEntry(null)}
                disabled={deleteBusyId === deleteConfirmEntry.id}
                className="rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = deleteConfirmEntry
                  setDeleteConfirmEntry(null)
                  await handleDeleteEntry(target)
                }}
                disabled={deleteBusyId === deleteConfirmEntry.id}
                className="rounded-full bg-rose-500/80 px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:-translate-y-0.5 hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-2">
                  <FiTrash2 /> Delete
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      <header className="mb-6 sm:mb-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Applied job history</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-app-fg sm:text-3xl">Applications tracker</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-app-fg-muted">
          Review saved applications by save name, company, job description, and (for admins) applicant profile.
        </p>
      </header>

      <section className="ui-toolbar" aria-label="Search and filter applications">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-5">
          <div className="min-w-0 flex-1">
            <label htmlFor="applied-tracker-search" className="ui-field-label">
              <FiSearch className="text-app-fg-muted" aria-hidden />
              Search
            </label>
            <div className="ui-input-wrap px-3 py-2.5">
              <FiSearch className="shrink-0 text-app-fg-muted" aria-hidden />
              <input
                id="applied-tracker-search"
                value={search}
                onChange={handleSearchChange}
                placeholder="Save name, company, job title, description, or user…"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-sm text-app-fg placeholder:text-app-fg-muted/70 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid w-full grid-cols-2 gap-3 lg:w-auto lg:grid-cols-[10.5rem_10.5rem]">
            <label className="block">
              <span className="ui-field-label mb-1.5">
                <FiCalendar className="text-app-fg-muted" aria-hidden />
                From
              </span>
              <input
                type="date"
                value={createdFrom}
                onChange={(event) => {
                  setCreatedFrom(event.target.value)
                  setPage(1)
                }}
                className="ui-input-wrap w-full px-3 py-2.5 text-sm text-app-fg"
              />
            </label>
            <label className="block">
              <span className="ui-field-label mb-1.5">
                <FiCalendar className="text-app-fg-muted" aria-hidden />
                To
              </span>
              <input
                type="date"
                value={createdTo}
                onChange={(event) => {
                  setCreatedTo(event.target.value)
                  setPage(1)
                }}
                min={createdFrom || undefined}
                className="ui-input-wrap w-full px-3 py-2.5 text-sm text-app-fg"
              />
            </label>
          </div>
          <div className="w-full shrink-0 lg:max-w-xs lg:flex-initial">
            <div className="ui-field-label mb-1.5">
              <FiFilter className="text-app-fg-muted" aria-hidden />
              Status
            </div>
            <CustomSelect
              value={statusFilter}
              onChange={handleStatusFilterChange}
              options={statusSelectOptions}
            />
          </div>
        </div>
      </section>

      <div className="ui-card relative isolate z-0" role="region" aria-label="Application results">
        {loading ? (
          <div className="space-y-5">
            <div className="ui-table-wrap app-scrollbar p-1 sm:p-2">
              <table className="ui-table">
                <thead className="ui-table-head">
                  <tr>
                    <th className="px-3 py-2.5 sm:px-4">Saved as</th>
                    <th className="px-3 py-2.5 sm:px-4">Company</th>
                    <th className="px-3 py-2.5 sm:px-4">Status</th>
                    {profile?.role === 'admin' && <th className="px-3 py-2.5 sm:px-4">User</th>}
                    <th className="px-3 py-2.5 text-right sm:px-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: pageSize }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`} className="ui-table-row">
                      <td className="px-3 py-3.5 sm:px-4">
                        <div className="flex min-w-0 items-center gap-2">
                          <Skeleton className="h-4 w-4" rounded="full" />
                          <SkeletonLine className="w-44" />
                        </div>
                      </td>
                      <td className="px-3 py-3.5 sm:px-4">
                        <SkeletonLine className="w-36" />
                        <div className="mt-2">
                          <SkeletonText className="w-28" />
                        </div>
                      </td>
                      <td className="px-3 py-3.5 sm:px-4">
                        <Skeleton className="h-6 w-20" rounded="full" />
                      </td>
                      {profile?.role === 'admin' && (
                        <td className="px-3 py-3.5 sm:px-4">
                          <Skeleton className="h-7 w-28" rounded="full" />
                        </td>
                      )}
                      <td className="px-3 py-3.5 text-right sm:px-4">
                        <Skeleton className="ml-auto h-8 w-24" rounded="full" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-app-border-subtle pt-4 text-xs text-app-fg-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <SkeletonText className="w-20" />
                <Skeleton className="h-8 w-24" rounded="xl" />
                <SkeletonText className="w-40" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-20" rounded="full" />
                <SkeletonText className="w-24" />
                <Skeleton className="h-8 w-20" rounded="full" />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {entries.length === 0 ? (
              <p className="text-sm text-app-fg-muted">
                {!search.trim() && !statusFilter.trim() && totalCount === 0
                  ? 'No applied jobs saved yet.'
                  : 'No matching applications found.'}
              </p>
            ) : (
              <div className="space-y-5">
                <div className="ui-table-wrap app-scrollbar p-1 sm:p-2">
                  <table className="ui-table">
                    <thead className="ui-table-head">
                      <tr>
                        <th className="px-3 py-2.5 sm:px-4">Saved as</th>
                        <th className="px-3 py-2.5 sm:px-4">Company</th>
                        <th className="px-3 py-2.5 sm:px-4">Status</th>
                        {profile?.role === 'admin' && <th className="px-3 py-2.5 sm:px-4">User</th>}
                        <th className="px-3 py-2.5 text-right sm:px-4">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((entry) => {
                        const isSelf = Boolean(profile?.id && entry.profile_id === profile.id)
                        const userLabel =
                          (entry.profiles?.first_name ?? '').trim() ||
                          (entry.profiles?.email ?? '').trim() ||
                          'User'
                        const folderName = entry.folder_name
                        return (
                          <tr key={entry.id} className="ui-table-row">
                            <td className="px-3 py-3.5 text-app-fg-muted sm:px-4">
                              <div className="flex min-w-0 items-center gap-2">
                                <FiFileText className="shrink-0 text-app-accent" />
                                <span className="truncate text-app-fg" title={folderName}>
                                  {truncateFileName(folderName)}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3.5 sm:px-4">
                              <div className="text-sm font-semibold text-app-fg">
                                {entry.company_name || 'Company'}
                              </div>
                              <div className="text-xs text-app-fg-muted">Applied {formatDate(entry.created_at)}</div>
                            </td>
                            <td className="px-3 py-3.5 sm:px-4">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium ${applicationStatusPillClass(entry.status)}`}
                              >
                                {applicationStatusLabel(entry.status)}
                              </span>
                            </td>
                            {profile?.role === 'admin' && (
                              <td className="px-3 py-3.5 text-app-fg-muted sm:px-4">
                                <div
                                  className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                                    isSelf
                                      ? 'border-indigo-300/50 bg-indigo-500/25 text-indigo-50 ring-1 ring-indigo-400/30 shadow-[0_10px_22px_-14px_rgba(99,102,241,0.7)]'
                                      : 'border-white/10 bg-slate-950/35 text-slate-200'
                                  }`}
                                >
                                  <FiUser
                                    className={`shrink-0 ${
                                      isSelf ? 'text-indigo-200' : 'text-slate-300'
                                    }`}
                                  />
                                  <span className="truncate">{userLabel}</span>
                                </div>
                              </td>
                            )}
                            <td className="px-3 py-3.5 text-right sm:px-4">
                              <div className="flex flex-wrap justify-end gap-2">
                                <Link
                                  to={`/applied-history/${entry.id}`}
                                  className="ui-btn-ghost border-app-border-subtle py-1.5"
                                >
                                  Details <FiExternalLink className="shrink-0" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmEntry(entry)}
                                  disabled={deleteBusyId === entry.id}
                                  className="rounded-full border border-rose-400/40 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:border-rose-300 disabled:pointer-events-none disabled:opacity-40"
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <FiTrash2 /> Delete
                                  </span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col gap-3 border-t border-app-border-subtle pt-4 text-xs text-app-fg-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-app-fg-muted">Rows per page</span>
                    <div className="w-[5.5rem] shrink-0 sm:w-[6.5rem]">
                      <CustomSelect
                        value={String(pageSize)}
                        onChange={handlePageSizeChange}
                        options={pageSizeSelectOptions}
                      />
                    </div>
                    <span className="text-app-fg-muted">
                      Showing <span className="font-medium text-app-fg">{entries.length}</span> of{' '}
                      <span className="font-medium text-app-fg">{totalCount}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                      disabled={page === 1}
                      className="ui-btn-ghost disabled:pointer-events-none disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="tabular-nums text-app-fg-muted">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                      disabled={page >= totalPages}
                      className="ui-btn-ghost disabled:pointer-events-none disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
