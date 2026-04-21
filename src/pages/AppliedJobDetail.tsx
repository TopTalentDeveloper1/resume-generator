import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FiBriefcase, FiCheck, FiCopy, FiFileText, FiSave, FiUser, FiX } from 'react-icons/fi'
import { supabase } from '../lib/supabaseClient'
import { fetchAppliedJobDetail, updateAppliedJob } from '../lib/supabase/repositories'
import { useAuth } from '../hooks/useAuth'
import type { AppliedJob, ApplicationStatus } from '../types'
import LoadingSpinner from '../components/LoadingSpinner'
import { CustomSelect } from '../components/CustomSelect'
import {
  APPLICATION_STATUS_OPTIONS,
  applicationStatusDescription,
  isSelectableApplicationStatus,
} from '../lib/applicationStatus'
import toast from 'react-hot-toast'

type AppliedJobRow = AppliedJob & {
  profiles?: {
    first_name?: string | null
    last_name?: string | null
    email?: string | null
  } | null
}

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

export default function AppliedJobDetail() {
  const { id } = useParams()
  const { profile } = useAuth()
  const [entry, setEntry] = useState<AppliedJobRow | null>(null)
  const [statusDraft, setStatusDraft] = useState<ApplicationStatus>('applied')
  const [savingStatus, setSavingStatus] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const copyFeedbackTimerRef = useRef<number | null>(null)

  const clearCopyFeedbackTimer = useCallback(() => {
    if (copyFeedbackTimerRef.current != null) {
      window.clearTimeout(copyFeedbackTimerRef.current)
      copyFeedbackTimerRef.current = null
    }
  }, [])

  useEffect(() => () => clearCopyFeedbackTimer(), [clearCopyFeedbackTimer])

  const handleCopyJD = async (text: string) => {
    if (!text.trim()) return
    clearCopyFeedbackTimer()
    try {
      await navigator.clipboard.writeText(text)
      setCopyStatus('copied')
      copyFeedbackTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle')
        copyFeedbackTimerRef.current = null
      }, 2000)
    } catch {
      setCopyStatus('error')
      copyFeedbackTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle')
        copyFeedbackTimerRef.current = null
      }, 2000)
    }
  }

  const fetchEntry = useCallback(async () => {
    if (!id) {
      const msg = 'Missing application id.'
      setError(msg)
      toast.error(msg)
      return
    }
    setLoading(true)
    setError(null)
    const { data, error: fetchError } = await fetchAppliedJobDetail(supabase, id, {
      profileId: profile?.id,
      isAdmin: profile?.role === 'admin',
    })
    if (fetchError) {
      setError(fetchError.message)
      toast.error(fetchError.message)
      setEntry(null)
    } else {
      setEntry((data as AppliedJobRow) ?? null)
    }
    setLoading(false)
  }, [id, profile?.id, profile?.role])

  useEffect(() => {
    if (entry?.status) {
      setStatusDraft(entry.status)
    }
  }, [entry?.id, entry?.status])

  const handleSaveStatus = async () => {
    if (!id || !entry) return
    if (statusDraft === entry.status) return
    if (!isSelectableApplicationStatus(statusDraft)) {
      toast.error('Invalid status.')
      return
    }
    setSavingStatus(true)
    setError(null)
    const { data, error: saveError } = await updateAppliedJob(
      supabase,
      id,
      { status: statusDraft },
      { profileId: profile?.id, isAdmin: profile?.role === 'admin' },
    )
    if (saveError) {
      setError(saveError.message)
      toast.error(saveError.message)
    } else if (data) {
      setEntry(data as AppliedJobRow)
      toast.success('Status saved.')
    }
    setSavingStatus(false)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEntry()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchEntry])

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-indigo-300">Applied job details</p>
          <h1 className="text-2xl font-semibold text-white">Application details</h1>
        </div>
        <Link
          to="/applied-history"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-indigo-200"
        >
          Back to history
        </Link>
      </div>

      <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6 shadow-soft backdrop-blur">
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <LoadingSpinner label="Loading application" className="border-slate-400/40 border-t-slate-400" />
            Loading application...
          </div>
        ) : error ? (
          <p className="text-xs text-rose-400">{error}</p>
        ) : !entry ? (
          <p className="text-xs text-slate-400">Application not found.</p>
        ) : (
          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">
                  {entry.job_title || 'Role'}
                  {entry.company_name ? ` · ${entry.company_name}` : ''}
                </p>
                <p className="mt-1 text-xs text-slate-400">Applied {formatDate(entry.created_at)}</p>
              </div>
              {profile?.role === 'admin' && (
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-slate-200">
                  <FiUser className="text-indigo-200" />
                  {[entry.profiles?.first_name, entry.profiles?.last_name]
                    .filter(Boolean)
                    .join(' ') || entry.profiles?.email || 'Unknown user'}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4" role="group" aria-labelledby="application-status-heading">
              <p id="application-status-heading" className="text-xs font-semibold text-white">
                Application status
              </p>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0 flex-1">
                  <CustomSelect
                    className="mt-0"
                    value={statusDraft}
                    onChange={(next) =>
                      setStatusDraft(isSelectableApplicationStatus(next) ? next : entry.status)
                    }
                    options={APPLICATION_STATUS_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveStatus()}
                  disabled={savingStatus || statusDraft === entry.status}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-white/10 bg-indigo-500/80 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-indigo-400 hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingStatus ? (
                    <>
                      <LoadingSpinner label="Saving" className="h-3 w-3 border-white/40 border-t-white" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <FiSave /> Save status
                    </>
                  )}
                </button>
              </div>
              {applicationStatusDescription(statusDraft) && (
                <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                  {applicationStatusDescription(statusDraft)}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <FiFileText className="text-indigo-200" />
                <span className="font-semibold">Saved as:</span>
                <span className="text-slate-100">
                  {entry.folder_name}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Contains:{' '}
                <span className="font-semibold text-slate-300">resume.docx</span>,{' '}
                <span className="font-semibold text-slate-300">resume.pdf</span>,{' '}
                <span className="font-semibold text-slate-300">coverletter.txt</span>
              </p>
            </div>

            {entry.skills && entry.skills.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {entry.skills.map((skill) => (
                  <span
                    key={`${entry.id}-${skill}`}
                    className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}

            <div className="min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-xs text-slate-300">
              <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-white">
                  <FiBriefcase className="shrink-0 text-indigo-200" /> Job description
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyJD(entry.job_description ?? '')}
                  disabled={!entry.job_description?.trim()}
                  aria-label={
                    copyStatus === 'copied'
                      ? 'Copied to clipboard'
                      : copyStatus === 'error'
                        ? 'Copy failed, try again'
                        : 'Copy job description'
                  }
                  title={
                    copyStatus === 'copied'
                      ? 'Copied'
                      : copyStatus === 'error'
                        ? 'Copy failed — click to try again'
                        : 'Copy job description'
                  }
                  className={`inline-flex shrink-0 cursor-pointer rounded-full border border-white/10 p-2.5 text-slate-200 transition hover:border-indigo-400 hover:text-indigo-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/10 disabled:hover:text-slate-200 ${
                    copyStatus === 'copied'
                      ? 'border-emerald-500/50 text-emerald-200 hover:border-emerald-400/60 hover:text-emerald-100'
                      : copyStatus === 'error'
                        ? 'border-rose-500/50 text-rose-200 hover:border-rose-400/60 hover:text-rose-100'
                        : ''
                  }`}
                >
                  {copyStatus === 'copied' ? (
                    <FiCheck className="text-base" aria-hidden />
                  ) : copyStatus === 'error' ? (
                    <FiX className="text-base" aria-hidden />
                  ) : (
                    <FiCopy className="text-base" aria-hidden />
                  )}
                </button>
              </div>
              <p className="min-w-0 whitespace-pre-wrap break-words leading-relaxed text-slate-200 [overflow-wrap:anywhere]">
                {entry.job_description}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
