import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  FiBriefcase,
  FiCalendar,
  FiCheck,
  FiCopy,
  FiDownload,
  FiExternalLink,
  FiFileText,
  FiSave,
  FiUser,
  FiX,
} from 'react-icons/fi'
import { supabase } from '@/lib/supabaseClient'
import {
  fetchAppliedJobDetail,
  fetchCalendarEventsForApplication,
  insertCalendarEvent,
  updateAppliedJob,
} from '@/lib/supabase/repositories'
import { useAuth } from '@/hooks/useAuth'
import type { AppliedJob, ApplicationStatus } from '@/types'
import { CustomSelect } from '@/shared/ui/CustomSelect'
import LoadingSpinner from '@/shared/ui/LoadingSpinner'
import { Modal } from '@/shared/ui/Modal'
import { Skeleton, SkeletonLine, SkeletonText } from '@/shared/ui/Skeleton'
import { buildResumePdfBlob } from '@/lib/resumePdf'
import { getResumeTheme } from '@/lib/resumeStyles'
import { getResumeHeaderLayout } from '@/lib/resumeLayouts'
import {
  APPLICATION_STATUS_OPTIONS,
  applicationStatusDescription,
  isSelectableApplicationStatus,
} from '@/lib/applicationStatus'
import toast from 'react-hot-toast'

type AppliedJobRow = AppliedJob & {
  profiles?: {
    first_name?: string | null
    last_name?: string | null
    email?: string | null
  } | null
}

type CalendarEventRow = {
  id: string
  title: string
  starts_at: string
  ends_at: string
  created_by_name: string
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

const monthToLabel = (value?: string) => {
  if (!value) return ''
  if (value === 'Present') return 'Present'
  const [year, month] = value.split('-')
  if (!year || !month) return value
  const date = new Date(Number(year), Number(month) - 1)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('en-US', { month: 'short', year: 'numeric' })
}

const workModeLabel = (value?: 'remote' | 'hybrid' | 'onsite' | null) => {
  if (!value) return ''
  switch (value) {
    case 'remote':
      return 'Remote'
    case 'hybrid':
      return 'Hybrid'
    case 'onsite':
      return 'Onsite'
    default:
      return ''
  }
}

const sanitizeFilePart = (value: string, fallback: string) => {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return fallback
  return trimmed
    .replace(/[\s]+/g, '_')
    .replace(/[^\w-]+/g, '')
    .slice(0, 80) || fallback
}

const toDateTimeLocalValue = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const parseDateTimeLocal = (value: string) => {
  const d = new Date(value)
  return Number.isFinite(d.getTime()) ? d : null
}

const formatDateTimeRange = (startIso: string, endIso: string) => {
  const s = new Date(startIso)
  const e = new Date(endIso)
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return `${startIso} – ${endIso}`
  const day = s.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const st = s.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const et = e.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return `${day} · ${st}–${et}`
}

export default function AppliedJobDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [entry, setEntry] = useState<AppliedJobRow | null>(null)
  const [statusDraft, setStatusDraft] = useState<ApplicationStatus>('applied')
  const [savingStatus, setSavingStatus] = useState(false)
  const [downloadingResume, setDownloadingResume] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const copyFeedbackTimerRef = useRef<number | null>(null)

  const [calendarOpen, setCalendarOpen] = useState(false)
  const [calendarBusy, setCalendarBusy] = useState(false)
  const [calendarTitle, setCalendarTitle] = useState('Interview')
  const [calendarMeetingLink, setCalendarMeetingLink] = useState('')
  const [calendarDescription, setCalendarDescription] = useState('')
  const [calendarStartLocal, setCalendarStartLocal] = useState(() => {
    const d = new Date()
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0)
    return toDateTimeLocalValue(d)
  })
  const [calendarEndLocal, setCalendarEndLocal] = useState(() => {
    const d = new Date()
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15 + 30, 0, 0)
    return toDateTimeLocalValue(d)
  })

  const [meetingsLoading, setMeetingsLoading] = useState(false)
  const [meetings, setMeetings] = useState<CalendarEventRow[]>([])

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

  const openAddToCalendar = () => {
    if (!entry) return
    const company = (entry.company_name ?? '').trim()
    const role = (entry.job_title ?? '').trim()
    const title = [role || 'Interview', company ? `@ ${company}` : ''].filter(Boolean).join(' ')
    setCalendarTitle(title || 'Interview')
    setCalendarMeetingLink((entry.interview_meeting_link ?? '').trim())
    const applicationId = id?.trim() || ''
    const applicationLabel = [company || null, role || null].filter(Boolean).join(' · ')
    const descLines = [
      'From application tracker.',
      applicationId ? `ApplicationId: ${applicationId}` : null,
      applicationLabel ? `ApplicationLabel: ${applicationLabel}` : null,
      role ? `Role: ${role}` : null,
      company ? `Company: ${company}` : null,
      entry.folder_name ? `Saved as: ${entry.folder_name}` : null,
    ].filter(Boolean)
    setCalendarDescription(descLines.join('\n'))
    const d = new Date()
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0)
    const e = new Date(d)
    e.setMinutes(e.getMinutes() + 30)
    setCalendarStartLocal(toDateTimeLocalValue(d))
    setCalendarEndLocal(toDateTimeLocalValue(e))
    setCalendarOpen(true)
  }

  const createCalendarEvent = async () => {
    if (!profile?.id) return
    const s = parseDateTimeLocal(calendarStartLocal)
    const e = parseDateTimeLocal(calendarEndLocal)
    if (!s || !e) {
      toast.error('Invalid start/end time.')
      return
    }
    if (e <= s) {
      toast.error('End time must be after start time.')
      return
    }

    setCalendarBusy(true)
    try {
      const { data: inserted, error: insertError } = await insertCalendarEvent(supabase, {
        created_by: profile.id,
        title: calendarTitle.trim() || 'Interview',
        description: calendarDescription.trim() || null,
        meeting_link: calendarMeetingLink.trim() || null,
        starts_at: s.toISOString(),
        ends_at: e.toISOString(),
      })
      if (insertError) throw insertError
      toast.success('Added to calendar.')
      setCalendarOpen(false)
      await fetchMeetings({ silent: true })
      navigate('/calendar', { state: { openEventId: (inserted as { id?: string } | null)?.id ?? null } })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to add to calendar.'
      toast.error(msg)
    } finally {
      setCalendarBusy(false)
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
      const row = (data as AppliedJobRow) ?? null
      setEntry(row)
      if (row && isSelectableApplicationStatus(row.status)) {
        setStatusDraft(row.status)
      }
    }
    setLoading(false)
  }, [id, profile?.id, profile?.role])

  const fetchMeetings = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? false
    const applicationId = id?.trim()
    if (!applicationId) {
      setMeetings([])
      return
    }
    if (!silent) setMeetingsLoading(true)
    const { data, error: fetchError } = await fetchCalendarEventsForApplication(supabase, applicationId)
    if (fetchError) {
      setMeetings([])
      if (!silent) setMeetingsLoading(false)
      return
    }
    setMeetings((data as CalendarEventRow[]) ?? [])
    if (!silent) setMeetingsLoading(false)
  }, [id])

  const handleDownloadResume = async () => {
    if (!entry) return
    const snapshot = entry.resume_snapshot
    if (!snapshot) {
      toast.error('No saved resume snapshot found for this application.')
      return
    }
    if (!profile?.id && profile?.role !== 'admin') {
      toast.error('You must be signed in to download a resume.')
      return
    }

    setDownloadingResume(true)
    try {
      const ownerProfileId = entry.profile_id
      const storedThemeId = (() => {
        try {
          return localStorage.getItem(`resumeStyle:${ownerProfileId}`)
        } catch {
          return null
        }
      })()
      const theme = getResumeTheme(storedThemeId)
      const headerLayoutId = (() => {
        try {
          return getResumeHeaderLayout(localStorage.getItem(`resumeHeaderLayout:${ownerProfileId}`))
        } catch {
          return getResumeHeaderLayout(null)
        }
      })()

      const isOwner = Boolean(profile?.id && ownerProfileId === profile.id)
      const fullName = isOwner
        ? [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
        : [entry.profiles?.first_name, entry.profiles?.last_name].filter(Boolean).join(' ').trim() ||
          entry.profiles?.email ||
          'Candidate'

      const titleLine = isOwner ? profile?.role_title ?? '' : ''
      const locationLine = isOwner ? profile?.location ?? '' : ''
      const contactLine = isOwner
        ? [profile?.phone_number, profile?.email, profile?.linkedin_url].filter(Boolean).join(' | ')
        : [entry.profiles?.email].filter(Boolean).join(' | ')

      const displaySkills =
        (snapshot.skillDisplayLines && snapshot.skillDisplayLines.length > 0
          ? snapshot.skillDisplayLines
          : snapshot.skills ?? []
        ).filter((s) => Boolean((s ?? '').trim()))

      const pdfWork = (snapshot.workHistory ?? []).map((item) => ({
        title: item.title || 'Role',
        dateRange: `${monthToLabel(item.start)} - ${monthToLabel(item.end)}`,
        company: item.company || 'Company',
        companyMeta: [item.location, workModeLabel(item.workMode)].filter(Boolean).join(' | '),
        bullets: (item.bullets ?? []).filter((b) => Boolean((b ?? '').trim())),
      }))

      const pdfEdu = (snapshot.education ?? []).map((edu) => ({
        headline: `${edu.degree} ${edu.field ? `in ${edu.field}` : ''}`.trim(),
        meta: [
          [edu.school, edu.location].filter(Boolean).join(' | '),
          `${monthToLabel(edu.start)} - ${monthToLabel(edu.end)}`,
        ]
          .filter(Boolean)
          .join(' | '),
      }))

      const pdfBlob = buildResumePdfBlob({
        fullName: fullName || 'Candidate',
        titleLine,
        locationLine,
        contactLine,
        summary: snapshot.summary ?? '',
        displaySkills,
        workHistory: pdfWork,
        education: pdfEdu,
        theme: theme.pdf,
        headerLayout: headerLayoutId,
      })

      const companySlug = sanitizeFilePart(entry.company_name ?? '', 'company')
      const roleSlug = sanitizeFilePart(entry.job_title ?? '', 'role')
      const fileName = `resume_${roleSlug}_${companySlug}.pdf`

      const url = URL.createObjectURL(pdfBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('Resume downloaded.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to download resume.'
      toast.error(msg)
    } finally {
      setDownloadingResume(false)
    }
  }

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
      const row = data as AppliedJobRow
      setEntry(row)
      if (isSelectableApplicationStatus(row.status)) {
        setStatusDraft(row.status)
      }
      toast.success('Status saved.')
    }
    setSavingStatus(false)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEntry()
      fetchMeetings()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchEntry, fetchMeetings])

  return (
    <div className="ui-page-narrow">
      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Applied job details</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-app-fg">Application details</h1>
        </div>
        <Link to="/applied-history" className="ui-btn-ghost self-start sm:self-auto">
          Back to history
        </Link>
      </div>

      <div className="ui-card">
        {loading ? (
          <div className="min-w-0 space-y-6">
            <div className="flex flex-col gap-3 border-b border-app-border-subtle pb-6 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <SkeletonLine className="w-64" />
                <SkeletonText className="w-32" />
              </div>
              {profile?.role === 'admin' && <Skeleton className="h-8 w-44" rounded="full" />}
            </div>
            <div className="rounded-2xl border border-app-border-subtle bg-app-elevated/50 p-4 sm:p-5">
              <SkeletonText className="w-36" />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <Skeleton className="h-10 w-full sm:w-72" rounded="2xl" />
                <Skeleton className="h-10 w-32" rounded="full" />
              </div>
              <div className="mt-3 space-y-2">
                <SkeletonText className="w-full" />
                <SkeletonText className="w-5/6" />
              </div>
            </div>
            <div className="space-y-2">
              <SkeletonText className="w-32" />
              <SkeletonLine className="w-full" />
              <SkeletonText className="w-56" />
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 10 }).map((_, idx) => (
                <Skeleton key={`chip-${idx}`} className="h-6 w-20" rounded="full" />
              ))}
            </div>
            <div className="rounded-2xl border border-app-border-subtle bg-app-elevated/50 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <SkeletonLine className="w-40" />
                <Skeleton className="h-8 w-24" rounded="full" />
              </div>
              <div className="mt-3 space-y-2">
                <SkeletonText className="w-full" />
                <SkeletonText className="w-11/12" />
                <SkeletonText className="w-10/12" />
                <SkeletonText className="w-9/12" />
              </div>
            </div>
          </div>
        ) : error ? (
          <p className="text-sm text-app-fg-muted">Unable to load application.</p>
        ) : !entry ? (
          <p className="text-sm text-app-fg-muted">Application not found.</p>
        ) : (
          <div className="min-w-0 space-y-6">
            <div className="flex flex-col gap-3 border-b border-app-border-subtle pb-6 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-base font-semibold leading-snug text-app-fg sm:text-lg">
                  {entry.job_title || 'Role'}
                  {entry.company_name ? (
                    <span className="text-app-fg-muted"> · {entry.company_name}</span>
                  ) : null}
                </p>
                <p className="mt-1.5 text-xs text-app-fg-muted">Applied {formatDate(entry.created_at)}</p>
              </div>
              {profile?.role === 'admin' && (
                <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-border-subtle bg-app-depth/60 px-3 py-1.5 text-xs text-app-fg">
                  <FiUser className="shrink-0 text-app-accent" />
                  <span className="truncate">
                    {[entry.profiles?.first_name, entry.profiles?.last_name].filter(Boolean).join(' ') ||
                      entry.profiles?.email ||
                      'Unknown user'}
                  </span>
                </div>
              )}
            </div>

            <div
              className="rounded-2xl border border-app-border-subtle bg-app-elevated/50 p-4 sm:p-5"
              role="group"
              aria-labelledby="application-status-heading"
            >
              <p id="application-status-heading" className="text-xs font-semibold uppercase tracking-wide text-app-fg">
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
                <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => void handleSaveStatus()}
                    disabled={savingStatus || statusDraft === entry.status}
                    className="ui-btn-primary border-0"
                  >
                    {savingStatus ? (
                      <>
                        <LoadingSpinner label="Saving" className="h-3 w-3 border-white/35 border-t-white" />
                        Saving…
                      </>
                    ) : (
                      <>
                        <FiSave /> Save status
                      </>
                    )}
                  </button>
                </div>
              </div>
              {applicationStatusDescription(statusDraft) && (
                <p className="mt-3 text-[11px] leading-relaxed text-app-fg-muted">
                  {applicationStatusDescription(statusDraft)}
                </p>
              )}
            </div>

            <section
              className="rounded-2xl border border-app-border-subtle bg-app-elevated/50 p-4 sm:p-5"
              aria-label="Resume"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-app-fg">Resume</p>
                  <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-app-fg-muted">
                    <FiFileText className="inline shrink-0 text-app-accent" />
                    <span className="font-semibold text-app-fg">Saved as:</span>
                    <span className="break-all text-app-fg">{entry.folder_name}</span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-app-fg-muted">
                    Files:{' '}
                    <span className="font-medium text-app-fg">resume.docx</span>,{' '}
                    <span className="font-medium text-app-fg">resume.pdf</span>,{' '}
                    <span className="font-medium text-app-fg">coverletter.txt</span>
                  </p>
                </div>

                <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                  <button
                    type="button"
                    onClick={() => void handleDownloadResume()}
                    disabled={downloadingResume || !entry.resume_snapshot}
                    className="ui-btn-primary border-0"
                    title={
                      entry.resume_snapshot
                        ? 'Recreate and download the resume as PDF'
                        : 'This entry was saved without a resume snapshot'
                    }
                  >
                    {downloadingResume ? (
                      <>
                        <LoadingSpinner label="Downloading" className="h-3 w-3 border-white/35 border-t-white" />
                        Downloading…
                      </>
                    ) : (
                      <>
                        <FiDownload /> Download resume (PDF)
                      </>
                    )}
                  </button>
                  {!entry.resume_snapshot ? (
                    <p className="max-w-xs text-[11px] leading-relaxed text-amber-200/80">
                      This application doesn’t have a saved resume snapshot, so it can’t be reproduced here.
                    </p>
                  ) : (
                    <p className="max-w-xs text-[11px] leading-relaxed text-app-fg-muted">
                      Recreates the resume using your current resume style settings.
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section
              className="rounded-2xl border border-app-border-subtle bg-app-elevated/50 p-4 sm:p-5"
              aria-label="Meetings"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-app-fg">Meetings</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-app-fg-muted">
                    Meetings linked to this application.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={openAddToCalendar}
                    className="ui-btn-ghost border-app-border-subtle py-2.5"
                    title="Create a calendar event linked to this application"
                  >
                    <FiCalendar /> Add to calendar
                  </button>
                  <button
                    type="button"
                    onClick={() => void fetchMeetings()}
                    disabled={meetingsLoading}
                    className="ui-btn-ghost border-app-border-subtle py-2.5 disabled:opacity-50"
                  >
                    {meetingsLoading ? 'Refreshing…' : 'Refresh'}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                {meetingsLoading ? (
                  <p className="text-sm text-app-fg-muted">Loading meetings…</p>
                ) : meetings.length === 0 ? (
                  <p className="text-sm text-app-fg-muted">No meetings linked yet.</p>
                ) : (
                  <div className="space-y-2">
                    {meetings.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-col gap-2 rounded-2xl border border-app-border-subtle bg-app-depth/40 p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-app-fg">{m.title}</p>
                          <p className="mt-1 text-xs text-app-fg-muted">{formatDateTimeRange(m.starts_at, m.ends_at)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('/calendar', { state: { openEventId: m.id } })}
                          className="ui-btn-ghost border-app-border-subtle py-1.5"
                        >
                          Open <FiExternalLink className="shrink-0" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {entry.skills && entry.skills.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {entry.skills.map((skill) => (
                  <span
                    key={`${entry.id}-${skill}`}
                    className="rounded-full border border-app-border-subtle bg-app-depth/50 px-2.5 py-1 text-[11px] text-app-fg"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}

            {entry.resume_snapshot?.skillGaps && entry.resume_snapshot.skillGaps.length > 0 && (
              <section className="rounded-2xl border border-amber-400/25 bg-amber-400/5 p-4">
                <h2 className="text-sm font-semibold text-amber-100">Job requirement gaps</h2>
                <p className="mt-1 text-xs text-app-fg-muted">
                  Excluded from the resume because candidate evidence was not available.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {entry.resume_snapshot.skillGaps.map((skill) => (
                    <span
                      key={`${entry.id}-gap-${skill}`}
                      className="rounded-full border border-amber-300/25 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-100"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </section>
            )}

            <Modal
              open={calendarOpen}
              onClose={() => setCalendarOpen(false)}
              eyebrow="Calendar"
              title="Add to calendar"
              description="Create a meeting/event for this application."
            >
              <div className="grid gap-3">
                <label className="block">
                  <span className="ui-field-label mb-1.5">Title</span>
                  <input
                    value={calendarTitle}
                    onChange={(e) => setCalendarTitle(e.target.value)}
                    className="ui-input-wrap w-full px-3 py-2.5 text-sm text-app-fg"
                  />
                </label>
                <label className="block">
                  <span className="ui-field-label mb-1.5">Meeting link (optional)</span>
                  <input
                    value={calendarMeetingLink}
                    onChange={(e) => setCalendarMeetingLink(e.target.value)}
                    placeholder="https://meet.google.com/…"
                    className="ui-input-wrap w-full px-3 py-2.5 text-sm text-app-fg"
                  />
                </label>
                <label className="block">
                  <span className="ui-field-label mb-1.5">Description (optional)</span>
                  <textarea
                    value={calendarDescription}
                    onChange={(e) => setCalendarDescription(e.target.value)}
                    rows={3}
                    className="ui-input-wrap w-full px-3 py-2.5 text-sm text-app-fg"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="ui-field-label mb-1.5">Start</span>
                    <input
                      type="datetime-local"
                      value={calendarStartLocal}
                      onChange={(e) => setCalendarStartLocal(e.target.value)}
                      className="ui-input-wrap w-full px-3 py-2.5 text-sm text-app-fg"
                    />
                  </label>
                  <label className="block">
                    <span className="ui-field-label mb-1.5">End</span>
                    <input
                      type="datetime-local"
                      value={calendarEndLocal}
                      onChange={(e) => setCalendarEndLocal(e.target.value)}
                      className="ui-input-wrap w-full px-3 py-2.5 text-sm text-app-fg"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setCalendarOpen(false)}
                  disabled={calendarBusy}
                  className="rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void createCalendarEvent()}
                  disabled={calendarBusy}
                  className="rounded-full bg-indigo-500/80 px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:-translate-y-0.5 hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {calendarBusy ? (
                    <span className="inline-flex items-center gap-2">
                      <LoadingSpinner label="Creating" className="border-slate-200/40 border-t-slate-200" />
                      Creating…
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <FiCalendar /> Add
                    </span>
                  )}
                </button>
              </div>
            </Modal>

            <div className="min-w-0 overflow-hidden rounded-2xl border border-app-border-subtle bg-app-elevated/50 p-4 text-sm text-app-fg-muted sm:p-5">
              <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 font-semibold text-app-fg">
                  <FiBriefcase className="shrink-0 text-app-accent" /> Job description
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
                  className={`inline-flex shrink-0 cursor-pointer rounded-full border border-app-border-subtle bg-app-depth/40 p-2.5 text-app-fg transition hover:border-app-accent/40 hover:text-app-accent-bright disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-app-border-subtle disabled:hover:text-app-fg ${
                    copyStatus === 'copied'
                      ? 'border-emerald-500/45 text-emerald-200 hover:border-emerald-400/55 hover:text-emerald-100'
                      : copyStatus === 'error'
                        ? 'border-rose-500/45 text-rose-200 hover:border-rose-400/55 hover:text-rose-100'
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
              <p className="min-w-0 whitespace-pre-wrap break-words leading-relaxed text-app-fg [overflow-wrap:anywhere]">
                {entry.job_description}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
