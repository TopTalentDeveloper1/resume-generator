import { useEffect, useMemo, useState } from 'react'
import { FiCheckCircle, FiTrash2, FiUserCheck, FiXCircle } from 'react-icons/fi'
import { supabase } from '../lib/supabaseClient'
import * as db from '../lib/supabase/repositories'
import { useAuth } from '../hooks/useAuth'
import type { Profile } from '../types'
import LoadingSpinner from '@/shared/ui/LoadingSpinner'
import { Skeleton, SkeletonLine, SkeletonText } from '@/shared/ui/Skeleton'
import toast from 'react-hot-toast'

type AdminConfirmModalState =
  | { kind: 'none' }
  | { kind: 'approve'; profileId: string; approved: boolean }
  | { kind: 'delete'; profileIds: string[] }

function buildProfileLabel(profile: Profile | undefined) {
  if (!profile) return 'this user'
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ').trim()
  return name || profile.email || 'this user'
}

export default function Admin() {
  const { session } = useAuth()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const currentUserId = session?.user?.id ?? null
  const [confirmModal, setConfirmModal] = useState<AdminConfirmModalState>({ kind: 'none' })
  const [confirmText, setConfirmText] = useState('')
  const [actionBusy, setActionBusy] = useState(false)

  const fetchProfiles = async () => {
    setLoading(true)
    const { data, error: fetchError } = await db.listProfilesForAdmin(supabase)

    if (fetchError) {
      setError(fetchError.message)
      toast.error(fetchError.message)
      setProfiles([])
    } else {
      setError(null)
      setProfiles((data as Profile[]) ?? [])
    }
    setLoading(false)
  }

  const visibleProfiles = useMemo(
    () => profiles.filter((profile) => profile.role !== 'admin'),
    [profiles],
  )
  const selectedCount = useMemo(
    () => Array.from(selectedIds).filter((id) => id !== currentUserId).length,
    [selectedIds, currentUserId],
  )
  const allSelected = useMemo(
    () =>
      visibleProfiles.length > 0 &&
      visibleProfiles.every((profile) => selectedIds.has(profile.id)),
    [visibleProfiles, selectedIds],
  )

  const toggleSelect = (profileId: string) => {
    if (profileId === currentUserId) return
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(profileId)) {
        next.delete(profileId)
      } else {
        next.add(profileId)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
      return
    }
    setSelectedIds(new Set(visibleProfiles.map((profile) => profile.id)))
  }

  const updateApproval = async (profileId: string, approved: boolean) => {
    setActionBusy(true)
    const { error: approveError } = await db.setProfileApproval(supabase, profileId, approved)

    if (approveError) {
      setError(approveError.message)
      toast.error(approveError.message)
      setActionBusy(false)
      return
    }
    toast.success(approved ? 'User approved.' : 'User disapproved.')
    await fetchProfiles()
    setActionBusy(false)
  }

  const handleDelete = async (ids: string[]) => {
    const safeIds = ids.filter((id) => id !== currentUserId)
    if (safeIds.length === 0) return
    setActionBusy(true)
    const { error: deleteError } = await db.deleteProfilesByIds(supabase, safeIds)

    if (deleteError) {
      setError(deleteError.message)
      toast.error(deleteError.message)
      setActionBusy(false)
      return
    }

    setSelectedIds(new Set())
    toast.success(safeIds.length === 1 ? 'User deleted.' : 'Selected users deleted.')
    await fetchProfiles()
    setActionBusy(false)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProfiles()
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  const closeConfirmModal = () => {
    setConfirmModal({ kind: 'none' })
    setConfirmText('')
  }

  const confirmDeleteCount =
    confirmModal.kind === 'delete'
      ? confirmModal.profileIds.filter((id) => id !== currentUserId).length
      : 0
  const confirmDeleteRequiresTyping = confirmDeleteCount >= 2
  const canConfirmDelete = !confirmDeleteRequiresTyping || confirmText.trim().toLowerCase() === 'delete'

  const runConfirmAction = async () => {
    if (confirmModal.kind === 'approve') {
      const { profileId, approved } = confirmModal
      closeConfirmModal()
      await updateApproval(profileId, approved)
      return
    }
    if (confirmModal.kind === 'delete') {
      if (confirmDeleteCount === 0) {
        closeConfirmModal()
        return
      }
      if (!canConfirmDelete) return
      const ids = confirmModal.profileIds
      closeConfirmModal()
      await handleDelete(ids)
    }
  }

  const modalTitle =
    confirmModal.kind === 'approve'
      ? confirmModal.approved
        ? 'Approve user?'
        : 'Disapprove user?'
      : confirmModal.kind === 'delete'
        ? confirmDeleteCount === 1
          ? 'Delete user?'
          : `Delete ${confirmDeleteCount} users?`
        : ''

  const modalBody =
    confirmModal.kind === 'approve'
      ? `This will ${confirmModal.approved ? 'allow' : 'block'} access for ${buildProfileLabel(
          profiles.find((p) => p.id === confirmModal.profileId),
        )}.`
      : confirmModal.kind === 'delete'
        ? 'This permanently deletes profile rows and cascades related data (companies, education, applied jobs). Auth users must be removed separately.'
        : ''

  return (
    <div className="ui-page-admin">
      {confirmModal.kind !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle}
        >
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-950/95 p-5 shadow-[0_28px_80px_-48px_rgba(0,0,0,0.95)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Confirm</p>
                <h2 className="mt-1 text-lg font-semibold text-app-fg">{modalTitle}</h2>
                <p className="mt-2 text-sm leading-relaxed text-app-fg-muted">{modalBody}</p>
              </div>
              <button
                type="button"
                onClick={closeConfirmModal}
                disabled={actionBusy}
                className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Close
              </button>
            </div>

            {confirmModal.kind === 'delete' && confirmDeleteRequiresTyping && (
              <div className="mt-4 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4">
                <p className="text-xs font-semibold text-rose-200">Extra confirmation</p>
                <p className="mt-1 text-xs text-rose-100/80">
                  Type <span className="font-semibold">DELETE</span> to confirm removing {confirmDeleteCount} users.
                </p>
                <input
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="Type DELETE"
                  className="mt-3 w-full rounded-2xl border border-rose-500/30 bg-slate-950/40 px-4 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                />
              </div>
            )}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeConfirmModal}
                disabled={actionBusy}
                className="rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={runConfirmAction}
                disabled={actionBusy || (confirmModal.kind === 'delete' && !canConfirmDelete)}
                className={`rounded-full px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 ${
                  confirmModal.kind === 'delete' ? 'bg-rose-500/80 hover:bg-rose-500' : 'bg-indigo-500/80 hover:bg-indigo-500'
                }`}
              >
                {actionBusy ? (
                  <span className="inline-flex items-center gap-2">
                    <LoadingSpinner label="Working" className="border-slate-200/40 border-t-slate-200" />
                    Working...
                  </span>
                ) : confirmModal.kind === 'delete' ? (
                  confirmDeleteCount === 1 ? (
                    'Delete user'
                  ) : (
                    `Delete ${confirmDeleteCount} users`
                  )
                ) : confirmModal.kind === 'approve' ? (
                  confirmModal.approved ? (
                    'Approve'
                  ) : (
                    'Disapprove'
                  )
                ) : (
                  'Confirm'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Admin</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-app-fg">User management</h1>
          <p className="mt-2 max-w-2xl text-sm text-app-fg-muted">
            Approve, disapprove, or remove users. Deleting removes the profile and cascades related data.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchProfiles}
            disabled={loading || actionBusy}
            className="ui-btn-ghost disabled:pointer-events-none disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoadingSpinner label="Refreshing" className="border-slate-200/40 border-t-slate-200" />
                Refreshing...
              </>
            ) : (
              'Refresh'
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              const safeIds = Array.from(selectedIds).filter((id) => id !== currentUserId)
              if (safeIds.length === 0) return
              setConfirmModal({ kind: 'delete', profileIds: safeIds })
            }}
            disabled={selectedCount === 0 || actionBusy}
            className="rounded-full bg-rose-500/80 px-3 py-1.5 text-xs font-semibold text-white shadow-soft transition hover:-translate-y-0.5 hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2">
              <FiTrash2 /> Delete selected ({selectedCount})
            </span>
          </button>
        </div>
      </div>
      <div className="ui-card">
        {loading ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <SkeletonText className="w-28" />
                <SkeletonLine className="w-64" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-24" rounded="full" />
                <Skeleton className="h-8 w-44" rounded="full" />
              </div>
            </div>
            <div className="ui-table-wrap app-scrollbar p-1 sm:p-2">
              <table className="ui-table">
                <thead className="ui-table-head">
                  <tr>
                    <th className="px-3 py-2"><Skeleton className="h-4 w-4" rounded="sm" /></th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`} className="ui-table-row">
                      <td className="px-3 py-3"><Skeleton className="h-4 w-4" rounded="sm" /></td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-4 w-4" rounded="full" />
                          <SkeletonLine className="w-36" />
                        </div>
                      </td>
                      <td className="px-3 py-3"><SkeletonLine className="w-52" /></td>
                      <td className="px-3 py-3"><Skeleton className="h-6 w-16" rounded="full" /></td>
                      <td className="px-3 py-3"><Skeleton className="h-6 w-20" rounded="full" /></td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <Skeleton className="h-7 w-24" rounded="full" />
                          <Skeleton className="h-7 w-20" rounded="full" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleProfiles.length === 0 ? (
              <p className="text-xs text-slate-400">
                {error ? 'Unable to load users.' : 'Click refresh to load users.'}
              </p>
            ) : (
              <div className="ui-table-wrap app-scrollbar p-1 sm:p-2">
                <table className="ui-table">
                  <thead className="ui-table-head">
                    <tr>
                      <th className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleSelectAll}
                          className="h-4 w-4 appearance-none rounded border border-white/20 bg-slate-900 transition checked:border-indigo-400 checked:bg-indigo-500 checked:bg-[image:url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2020%2020%22%20fill=%22white%22%3E%3Cpath%20d=%22M16.704%205.293a1%201%200%200%201%200%201.414l-7.5%207.5a1%201%200%200%201-1.414%200l-3.5-3.5a1%201%200%201%201%201.414-1.414l2.793%202.793%206.793-6.793a1%201%200%200%201%201.414%200Z%22/%3E%3C/svg%3E')] checked:bg-center checked:bg-no-repeat focus:ring-2 focus:ring-indigo-400/40"
                        />
                      </th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Role</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProfiles.map((profile) => {
                      const isSelf = profile.id === currentUserId
                      return (
                        <tr key={profile.id} className="ui-table-row">
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              checked={!isSelf && selectedIds.has(profile.id)}
                              onChange={() => toggleSelect(profile.id)}
                              disabled={isSelf}
                              className="h-4 w-4 appearance-none rounded border border-white/20 bg-slate-900 transition checked:border-indigo-400 checked:bg-indigo-500 checked:bg-[image:url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2020%2020%22%20fill=%22white%22%3E%3Cpath%20d=%22M16.704%205.293a1%201%200%200%201%200%201.414l-7.5%207.5a1%201%200%200%201-1.414%200l-3.5-3.5a1%201%200%201%201%201.414-1.414l2.793%202.793%206.793-6.793a1%201%200%200%201%201.414%200Z%22/%3E%3C/svg%3E')] checked:bg-center checked:bg-no-repeat focus:ring-2 focus:ring-indigo-400/40 disabled:cursor-not-allowed disabled:opacity-50"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2 font-semibold text-white">
                              <FiUserCheck className="text-indigo-300" />
                              {profile.first_name} {profile.last_name}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-slate-400">{profile.email}</td>
                          <td className="px-3 py-3">
                            <span className="rounded-full bg-white/10 px-2 py-1 text-xs text-slate-300">
                              {profile.role}
                            </span>
                            {isSelf && (
                              <span className="ml-2 rounded-full bg-indigo-500/20 px-2 py-1 text-xs text-indigo-200">
                                You
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            {profile.approved_status ? (
                              <span className="rounded-full bg-emerald-500/20 px-2 py-1 text-xs text-emerald-200">
                                Approved
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-500/20 px-2 py-1 text-xs text-amber-200">
                                Pending
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap justify-end gap-2">
                              {profile.approved_status ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmModal({ kind: 'approve', profileId: profile.id, approved: false })
                                  }
                                  disabled={actionBusy}
                                  className="rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <FiXCircle /> Disapprove
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmModal({ kind: 'approve', profileId: profile.id, approved: true })
                                  }
                                  disabled={actionBusy}
                                  className="rounded-full bg-indigo-500/80 px-3 py-1 text-xs font-semibold text-white shadow-soft transition hover:-translate-y-0.5 hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <FiCheckCircle /> Approve
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setConfirmModal({ kind: 'delete', profileIds: [profile.id] })}
                                disabled={isSelf || actionBusy}
                                className="rounded-full border border-rose-400/40 px-3 py-1 text-xs font-semibold text-rose-200 transition hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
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
            )}
          </div>
        )}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-app-fg-muted">
        Note: Admin accounts are hidden here and cannot be deleted from this view. Deleting users
        removes their profile and related rows (companies, education, applied jobs). Auth users must be removed separately (service role
        or dashboard).
      </p>
    </div>
  )
}
