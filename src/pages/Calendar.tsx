import { useEffect, useMemo, useRef, useState } from 'react'
import { FiChevronLeft, FiChevronRight, FiCheck, FiClock, FiMoreVertical, FiPlus, FiSearch } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabaseClient'
import {
  deleteCalendarEvent,
  fetchAppliedJobsForCalendarLink,
  fetchAppliedJobDetail,
  fetchCalendarDirectory,
  fetchCalendarEvents,
  fetchCalendarUserLabels,
  insertCalendarEvent,
  updateCalendarEvent,
  upsertCalendarUserLabel,
} from '@/lib/supabase/repositories'
import { layoutDayEvents, type PositionedEvent } from '@/pages/calendar/layout'
import { Modal } from '@/shared/ui/Modal'

type CalendarEventRow = {
  id: string
  created_by: string
  created_by_name: string
  title: string
  description: string | null
  meeting_link?: string | null
  starts_at: string
  ends_at: string
  created_at: string
}

type CalendarDirectoryUser = {
  id: string
  display_name: string
  email: string
}

const toDateTimeLocalValue = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const parseDateTimeLocal = (value: string) => {
  // value is local time; convert to Date in local timezone
  const d = new Date(value)
  return Number.isFinite(d.getTime()) ? d : null
}

const iso = (d: Date) => d.toISOString()

const startOfDay = (d: Date) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

const startOfMonth = (d: Date) => {
  const x = new Date(d)
  x.setDate(1)
  x.setHours(0, 0, 0, 0)
  return x
}

const startOfWeekMonday = (d: Date) => {
  const x = startOfDay(d)
  const day = x.getDay() // 0 Sun
  const mondayOffset = (day + 6) % 7
  x.setDate(x.getDate() - mondayOffset)
  return x
}

const addDays = (d: Date, days: number) => {
  const x = new Date(d)
  x.setDate(x.getDate() + days)
  return x
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

const formatRangeLabel = (from: Date, toExclusive: Date) => {
  const to = addDays(toExclusive, -1)
  const sameMonth = from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()
  if (sameMonth) {
    return `${from.toLocaleDateString(undefined, { month: 'long' })} ${from.getFullYear()}`
  }
  return `${from.toLocaleDateString(undefined, { month: 'short' })} ${from.getFullYear()} — ${to.toLocaleDateString(undefined, { month: 'short' })} ${to.getFullYear()}`
}

const roundToMinutes = (d: Date, stepMinutes: number) => {
  const x = new Date(d)
  const mins = x.getMinutes()
  const rounded = Math.floor(mins / stepMinutes) * stepMinutes
  x.setMinutes(rounded, 0, 0)
  return x
}

const PX_PER_MIN = 1.0 // ~60px/hour, slightly denser
const HOUR_HEIGHT = 60 * PX_PER_MIN

const USER_COLOR_PALETTE = [
  '#1a73e8', // blue
  '#d93025', // red
  '#188038', // green
  '#a142f4', // purple
  '#f29900', // orange
  '#0b8043', // dark green
  '#c26401', // brown/orange
  '#e52592', // pink
] as const

const hashToIndex = (value: string, mod: number) => {
  let h = 0
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0
  return h % mod
}

const colorForUser = (userId: string) => USER_COLOR_PALETTE[hashToIndex(userId, USER_COLOR_PALETTE.length)] ?? '#1a73e8'

// `layoutDayEvents` extracted to `src/pages/calendar/layout.ts`.

const firstNameOnly = (value: string) => {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return ''
  return trimmed.split(/\s+/)[0] ?? trimmed
}

const extractRelatedApplication = (raw: string | null | undefined) => {
  const value = (raw ?? '').trim()
  if (!value) return { appId: '', appLabel: '', body: '' }
  const lines = value.split('\n')
  const idIdx = lines.findIndex((l) => /^ApplicationId:\s*/i.test(l))
  const labelIdx = lines.findIndex((l) => /^ApplicationLabel:\s*/i.test(l))
  const legacyIdx = lines.findIndex((l) => /^Application:\s*/i.test(l))

  const appId = idIdx >= 0 ? (lines[idIdx] ?? '').replace(/^ApplicationId:\s*/i, '').trim() : ''
  const appLabel =
    labelIdx >= 0 ? (lines[labelIdx] ?? '').replace(/^ApplicationLabel:\s*/i, '').trim() : ''

  const legacy = legacyIdx >= 0 ? (lines[legacyIdx] ?? '').replace(/^Application:\s*/i, '').trim() : ''
  const legacyIdMatch = legacy.match(/^\/applied-history\/([^/?#\s]+)$/i)
  const legacyId = legacyIdMatch?.[1] ?? ''

  const stripIdx = new Set<number>([idIdx, labelIdx, legacyIdx].filter((x) => x >= 0))
  const bodyLines = lines.filter((_, idx) => !stripIdx.has(idx))
  return { appId: appId || legacyId, appLabel, body: bodyLines.join('\n').trim() }
}

const buildDescriptionWithRelated = (body: string, appId: string, appLabel: string) => {
  const cleanBody = (body ?? '').trim()
  const cleanId = (appId ?? '').trim()
  const cleanLabel = (appLabel ?? '').trim()
  if (!cleanId) return cleanBody || null
  return [
    `ApplicationId: ${cleanId}`,
    cleanLabel ? `ApplicationLabel: ${cleanLabel}` : null,
    cleanBody || null,
  ]
    .filter(Boolean)
    .join('\n')
}

export default function Calendar() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [events, setEvents] = useState<CalendarEventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week')
  const [weekStart, setWeekStart] = useState(() => startOfWeekMonday(new Date()))
  const [monthAnchor, setMonthAnchor] = useState(() => startOfMonth(new Date()))
  const [query, setQuery] = useState('')
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [directoryUsers, setDirectoryUsers] = useState<CalendarDirectoryUser[]>([])
  const [selectedUserIds, setSelectedUserIds] = useState<Record<string, boolean>>({})
  const [userColors, setUserColors] = useState<Record<string, string>>({})
  const isAdmin = profile?.role === 'admin'
  const [openMenuForUserId, setOpenMenuForUserId] = useState<string | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('Meeting')
  const [description, setDescription] = useState('')
  const [meetingLink, setMeetingLink] = useState('')
  const [relatedApplicationId, setRelatedApplicationId] = useState('')
  const [relatedApplicationLabel, setRelatedApplicationLabel] = useState('')
  const [relatedSearch, setRelatedSearch] = useState('')
  const [relatedResults, setRelatedResults] = useState<
    Array<{
      id: string
      company_name: string | null
      job_title: string | null
      folder_name: string
      profiles?: { first_name?: string | null; last_name?: string | null; email?: string | null } | null
    }>
  >([])
  const [relatedLoading, setRelatedLoading] = useState(false)
  const [startLocal, setStartLocal] = useState(() => {
    const d = new Date()
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0)
    return toDateTimeLocalValue(d)
  })
  const [endLocal, setEndLocal] = useState(() => {
    const d = new Date()
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15 + 30, 0, 0)
    return toDateTimeLocalValue(d)
  })
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventRow | null>(null)
  const [editing, setEditing] = useState(false)
  const [canOpenRelatedJob, setCanOpenRelatedJob] = useState(true)
  const canEditSelected = Boolean(
    selectedEvent &&
      profile &&
      (profile.role === 'admin' || (profile.id && selectedEvent.created_by === profile.id)),
  )

  const weekRange = useMemo(() => {
    const from = new Date(weekStart)
    const to = new Date(weekStart)
    to.setDate(to.getDate() + 7)
    return { from, to }
  }, [weekStart])

  const monthRange = useMemo(() => {
    const from = startOfMonth(monthAnchor)
    const to = startOfMonth(addDays(from, 32)) // next month
    return { from, to }
  }, [monthAnchor])

  const range = viewMode === 'month' ? monthRange : weekRange
  const rangeRef = useRef(range)
  useEffect(() => {
    rangeRef.current = range
  }, [range])

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(range.from)
      d.setDate(d.getDate() + i)
      return d
    })
  }, [range.from])

  const rangeLabel = useMemo(() => formatRangeLabel(range.from, range.to), [range.from, range.to])

  const monthGridDays = useMemo(() => {
    const first = startOfMonth(monthAnchor)
    const firstDay = first.getDay() // 0 Sun
    const start = addDays(first, -firstDay) // start on Sunday like Google month view
    return Array.from({ length: 42 }, (_, i) => addDays(start, i))
  }, [monthAnchor])

  const fetchWeek = async (r?: { from: Date; to: Date }) => {
    const rr = r ?? rangeRef.current
    setLoading(true)
    try {
      const { data, error } = await fetchCalendarEvents(supabase, { from: iso(rr.from), to: iso(rr.to) })
      if (error) throw error
      setEvents((data ?? []) as unknown as CalendarEventRow[])
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load calendar.'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchWeek()
  }, [range.from.getTime(), viewMode])

  const pendingOpenEventIdRef = useRef<string | null>(null)
  useEffect(() => {
    const state = location.state as { openEventId?: string | null } | null
    const id = state?.openEventId ?? null
    if (id) pendingOpenEventIdRef.current = id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const pending = pendingOpenEventIdRef.current
    if (!pending) return
    const ev = events.find((e) => e.id === pending)
    if (!ev) return
    pendingOpenEventIdRef.current = null
    openEvent(ev)
    navigate('.', { replace: true, state: null })
  }, [events, navigate])

  const fetchDirectory = async () => {
    try {
      const { data, error } = await fetchCalendarDirectory(supabase)
      if (error) throw error
      const users = (data ?? []) as CalendarDirectoryUser[]
      setDirectoryUsers(users)
      setSelectedUserIds((prev) => {
        if (Object.keys(prev).length > 0) return prev
        const all: Record<string, boolean> = {}
        for (const u of users) all[u.id] = true
        return all
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load user directory.'
      toast.error(msg)
    }
  }

  useEffect(() => {
    fetchDirectory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchUserLabels = async () => {
    try {
      const { data, error } = await fetchCalendarUserLabels(supabase)
      if (error) throw error
      const map: Record<string, string> = {}
      for (const row of (data ?? []) as Array<{ user_id: string; color: string }>) {
        if (row.user_id && row.color) map[row.user_id] = row.color
      }
      setUserColors(map)
    } catch (err) {
      // Non-fatal: we fall back to deterministic colors.
      // eslint-disable-next-line no-console
      console.warn(err)
    }
  }

  useEffect(() => {
    fetchUserLabels()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setUserLabelColor = async (userId: string, color: string) => {
    let prevColor: string | undefined
    setUserColors((prev) => {
      prevColor = prev[userId]
      return { ...prev, [userId]: color }
    })
    const { error } = await upsertCalendarUserLabel(supabase, {
      user_id: userId,
      color,
      updated_at: new Date().toISOString(),
    })
    if (error) {
      // revert
      setUserColors((prev) => {
        const next = { ...prev }
        if (prevColor) next[userId] = prevColor
        else delete next[userId]
        return next
      })
      toast.error(error.message)
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuForUserId(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const visibleEvents = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = events.filter((e) => selectedUserIds[e.created_by] !== false)
    if (!q) return base
    return base.filter(
      (e) => (e.title ?? '').toLowerCase().includes(q) || (e.created_by_name ?? '').toLowerCase().includes(q),
    )
  }, [events, query, selectedUserIds])

  const positioned = useMemo(() => {
    const map = new Map<string, CalendarEventRow[]>()
    for (const d of days) map.set(d.toDateString(), [])
    for (const ev of visibleEvents) {
      const d = new Date(ev.starts_at)
      const key = d.toDateString()
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(ev)
    }
    const out: Array<PositionedEvent<CalendarEventRow>> = []
    for (const d of days) {
      out.push(...layoutDayEvents(map.get(d.toDateString()) ?? [], startOfDay(d), PX_PER_MIN))
    }
    return out
  }, [days, visibleEvents])

  const positionedByDayKey = useMemo(() => {
    const map = new Map<string, Array<PositionedEvent<CalendarEventRow>>>()
    for (const d of days) map.set(startOfDay(d).toDateString(), [])
    for (const ev of positioned) {
      const key = ev.dayKey
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(ev)
    }
    return map
  }, [days, positioned])

  const miniMonth = useMemo(() => {
    const first = startOfMonth(monthAnchor)
    const firstDay = first.getDay() // 0 Sun
    const start = addDays(first, -firstDay) // start on Sunday like Google mini calendar
    return Array.from({ length: 42 }, (_, i) => addDays(start, i))
  }, [monthAnchor])

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 60_000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    // Live sync across users (shared calendar).
    // If Realtime isn't enabled, this silently does nothing.
    const channel = supabase
      .channel('calendar-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calendar_events' },
        () => {
          fetchWeek()
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calendar_user_labels' },
        () => {
          fetchUserLabels()
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const createEvent = async () => {
    if (!profile?.id) return
    const s = parseDateTimeLocal(startLocal)
    const e = parseDateTimeLocal(endLocal)
    if (!s || !e) {
      toast.error('Invalid start/end time.')
      return
    }
    if (e <= s) {
      toast.error('End time must be after start time.')
      return
    }

    try {
      const { error } = await insertCalendarEvent(supabase, {
        created_by: profile.id,
        title: title.trim() || 'Meeting',
        description: buildDescriptionWithRelated(description, relatedApplicationId, relatedApplicationLabel),
        meeting_link: meetingLink.trim() || null,
        starts_at: s.toISOString(),
        ends_at: e.toISOString(),
      })
      if (error) throw error
      toast.success('Meeting added.')
      setCreateOpen(false)
      setSelectedEvent(null)
      setEditing(false)
      fetchWeek()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create meeting.'
      toast.error(msg)
    }
  }

  const openCreateAt = (d: Date) => {
    setSelectedEvent(null)
    setEditing(false)
    setDescription('')
    setMeetingLink('')
    setRelatedApplicationId('')
    setRelatedApplicationLabel('')
    setRelatedSearch('')
    setRelatedResults([])
    const s = roundToMinutes(d, 15)
    const e = new Date(s)
    e.setMinutes(e.getMinutes() + 30)
    setStartLocal(toDateTimeLocalValue(s))
    setEndLocal(toDateTimeLocalValue(e))
    setTitle('Meeting')
    setCreateOpen(true)
  }

  const openCreateEmpty = () => {
    setSelectedEvent(null)
    setEditing(false)
    setTitle('Meeting')
    setDescription('')
    setMeetingLink('')
    setRelatedApplicationId('')
    setRelatedApplicationLabel('')
    setRelatedSearch('')
    setRelatedResults([])
    const s = roundToMinutes(new Date(), 15)
    const e = new Date(s)
    e.setMinutes(e.getMinutes() + 30)
    setStartLocal(toDateTimeLocalValue(s))
    setEndLocal(toDateTimeLocalValue(e))
    setCreateOpen(true)
  }

  const closeModal = () => {
    setCreateOpen(false)
    setSelectedEvent(null)
    setEditing(false)
  }

  useEffect(() => {
    // Fallback scroll (if "today" isn't in the visible week).
    const el = scrollRef.current
    if (!el) return
    if (viewMode !== 'week') return
    const now = new Date()
    const inRange = now >= range.from && now < range.to
    if (inRange) return
    const y = 8 * HOUR_HEIGHT
    el.scrollTop = Math.max(0, y - 40)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    // On load and when switching weeks, center the current time line if today is visible.
    const el = scrollRef.current
    if (!el) return
    if (viewMode !== 'week') return
    const now = new Date(nowTick)
    const inRange = now >= range.from && now < range.to
    if (!inRange) return
    const top = (now.getHours() * 60 + now.getMinutes()) * PX_PER_MIN
    const center = top - el.clientHeight / 2
    requestAnimationFrame(() => {
      el.scrollTop = Math.max(0, center)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range.from.getTime(), viewMode])

  const openEvent = (ev: CalendarEventRow) => {
    setSelectedEvent(ev)
    setEditing(false)
    setTitle(ev.title)
    const extracted = extractRelatedApplication(ev.description)
    setDescription(extracted.body)
    setRelatedApplicationId(extracted.appId)
    setRelatedApplicationLabel(extracted.appLabel)
    setRelatedSearch('')
    setRelatedResults([])
    setMeetingLink(ev.meeting_link ?? '')
    setStartLocal(toDateTimeLocalValue(new Date(ev.starts_at)))
    setEndLocal(toDateTimeLocalValue(new Date(ev.ends_at)))
    setCreateOpen(true)
  }

  useEffect(() => {
    const appId = relatedApplicationId.trim()
    if (!createOpen || !appId) {
      setCanOpenRelatedJob(true)
      return
    }
    if (profile?.role === 'admin') {
      setCanOpenRelatedJob(true)
      return
    }
    if (!profile?.id) {
      setCanOpenRelatedJob(false)
      return
    }

    let cancelled = false
    const run = async () => {
      const { error } = await fetchAppliedJobDetail(supabase, appId, {
        profileId: profile.id,
        isAdmin: false,
      })
      if (cancelled) return
      setCanOpenRelatedJob(!error)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [createOpen, profile?.id, profile?.role, relatedApplicationId])

  const saveEdit = async () => {
    if (!selectedEvent || !profile?.id) return
    if (!canEditSelected) return
    const s = parseDateTimeLocal(startLocal)
    const e = parseDateTimeLocal(endLocal)
    if (!s || !e) {
      toast.error('Invalid start/end time.')
      return
    }
    if (e <= s) {
      toast.error('End time must be after start time.')
      return
    }
    try {
      const { error } = await updateCalendarEvent(supabase, selectedEvent.id, {
        title: title.trim() || 'Meeting',
        description: buildDescriptionWithRelated(description, relatedApplicationId, relatedApplicationLabel),
        meeting_link: meetingLink.trim() || null,
        starts_at: s.toISOString(),
        ends_at: e.toISOString(),
      })
      if (error) throw error
      toast.success('Meeting updated.')
      setCreateOpen(false)
      setSelectedEvent(null)
      setEditing(false)
      fetchWeek()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update meeting.'
      toast.error(msg)
    }
  }

  const removeSelected = async () => {
    if (!selectedEvent) return
    if (!canEditSelected) return
    try {
      const { error } = await deleteCalendarEvent(supabase, selectedEvent.id)
      if (error) throw error
      toast.success('Meeting deleted.')
      setCreateOpen(false)
      setSelectedEvent(null)
      setEditing(false)
      fetchWeek()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to delete meeting.'
      toast.error(msg)
    }
  }

  useEffect(() => {
    if (!createOpen) return
    if (selectedEvent && !editing) return
    const term = relatedSearch.trim()
    if (term.length < 2) {
      setRelatedResults([])
      setRelatedLoading(false)
      return
    }
    const timer = window.setTimeout(async () => {
      setRelatedLoading(true)
      const { data, error } = await fetchAppliedJobsForCalendarLink(supabase, {
        profileId: profile?.id,
        isAdmin: profile?.role === 'admin',
        search: term,
        limit: 12,
      })
      if (error) {
        setRelatedResults([])
        setRelatedLoading(false)
        return
      }
      setRelatedResults((data as typeof relatedResults) ?? [])
      setRelatedLoading(false)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [createOpen, editing, profile?.id, profile?.role, relatedSearch, selectedEvent])

  return (
    <div className="mx-auto w-full max-w-[1600px] px-2 py-3 sm:px-4 sm:py-5">
      {/* Top toolbar (Google Calendar-like) */}
      <div className="ui-card px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateEmpty}
              className="inline-flex items-center gap-2 rounded-full bg-indigo-500/85 px-4 py-2 text-xs font-semibold text-white shadow-app-soft transition hover:bg-indigo-500"
            >
              <FiPlus /> Create
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date()
                setWeekStart(startOfWeekMonday(now))
                setMonthAnchor(startOfMonth(now))
              }}
              className="ui-btn-ghost"
            >
              Today
            </button>
            <div className="flex items-center rounded-full border border-white/10 bg-slate-950/35 p-1">
              <button
                type="button"
                className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/5"
                onClick={() => {
                  if (viewMode === 'month') setMonthAnchor(addDays(monthAnchor, -30))
                  else setWeekStart(addDays(weekStart, -7))
                }}
                aria-label={viewMode === 'month' ? 'Previous month' : 'Previous week'}
              >
                <FiChevronLeft />
              </button>
              <button
                type="button"
                className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/5"
                onClick={() => {
                  if (viewMode === 'month') setMonthAnchor(addDays(monthAnchor, 30))
                  else setWeekStart(addDays(weekStart, 7))
                }}
                aria-label={viewMode === 'month' ? 'Next month' : 'Next week'}
              >
                <FiChevronRight />
              </button>
            </div>
            <div className="ml-1 flex items-center rounded-full border border-white/10 bg-slate-950/35 p-1">
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'week' ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'month' ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                Month
              </button>
            </div>
            <div className="ml-1">
              <p className="text-sm font-semibold text-white">{rangeLabel}</p>
              <p className="text-[11px] text-slate-400">
                {range.from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} –{' '}
                {addDays(range.to, -1).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </p>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2">
            <div className="relative w-full max-w-md">
              <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search meetings"
                className="w-full rounded-full border border-white/10 bg-slate-900/50 py-2 pl-9 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
        {/* Sidebar */}
        <aside className="ui-card h-fit p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Mini calendar</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/5"
                onClick={() => setMonthAnchor(addDays(monthAnchor, -30))}
                aria-label="Previous month"
              >
                <FiChevronLeft />
              </button>
              <button
                type="button"
                className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/5"
                onClick={() => setMonthAnchor(addDays(monthAnchor, 30))}
                aria-label="Next month"
              >
                <FiChevronRight />
              </button>
            </div>
          </div>
          <p className="mt-2 text-sm font-semibold text-white">
            {monthAnchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </p>

          <div className="mt-3 grid grid-cols-7 gap-1 text-[11px] text-slate-400">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x, idx) => (
              <div key={`${x}-${idx}`} className="text-center">
                {x}
              </div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1">
            {miniMonth.map((d) => {
              const inMonth = d.getMonth() === monthAnchor.getMonth()
              const isToday = sameDay(d, new Date())
              const isWeek = d >= range.from && d < range.to
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => setWeekStart(startOfWeekMonday(d))}
                  className={`h-8 rounded-full text-xs transition ${
                    isWeek ? 'bg-indigo-500/15 text-indigo-100 ring-1 ring-indigo-400/20' : 'text-slate-200 hover:bg-white/5'
                  } ${!inMonth ? 'opacity-40' : ''} ${isToday ? 'ring-1 ring-emerald-400/35' : ''}`}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-slate-950/35 p-3">
            <p className="text-xs font-semibold text-slate-200">Shared availability</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Everyone can see meetings to avoid overlap.
            </p>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
              <FiClock className="text-xs" /> {viewMode === 'month' ? 'Month view' : 'Week view'}
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/25 p-3">
            <p className="text-xs font-semibold text-slate-200">People</p>
            <p className="mt-1 text-[11px] text-slate-500">Toggle calendars + choose label colors.</p>
            <div className="mt-3 space-y-2">
              {directoryUsers.length === 0 ? (
                <p className="text-xs text-slate-500">No users loaded.</p>
              ) : (
                directoryUsers.map((u) => {
                  const enabled = selectedUserIds[u.id] !== false
                  const color = userColors[u.id] ?? colorForUser(u.id)
                  const canChangeColor = Boolean(profile && (isAdmin || profile.id === u.id))
                  return (
                    <div key={u.id} className="grid grid-cols-[1fr_44px] items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedUserIds((prev) => ({ ...prev, [u.id]: !(prev[u.id] !== false) }))}
                        className="flex w-full min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/5"
                        title={`${u.display_name}${u.email ? ` (${u.email})` : ''}`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                            enabled ? 'text-white' : 'border-white/15 bg-slate-950/20 text-transparent'
                          }`}
                          style={
                            enabled
                              ? { backgroundColor: color, borderColor: `${color}99` }
                              : undefined
                          }
                          aria-hidden
                        >
                          <FiCheck className="text-sm" />
                        </span>
                        <span className="truncate text-xs font-medium text-slate-200">
                          {u.display_name}
                        </span>
                      </button>
                      <div className="relative flex w-[44px] items-center justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuForUserId((prev) => (prev === u.id ? null : u.id))
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-slate-900/60 text-slate-200 transition hover:bg-slate-900/80"
                          aria-label="Open color menu"
                          title="Color options"
                        >
                          <FiMoreVertical />
                        </button>

                        {openMenuForUserId === u.id && (
                          <>
                            <button
                              type="button"
                              className="fixed inset-0 z-40 cursor-default"
                              onClick={() => setOpenMenuForUserId(null)}
                              aria-label="Close options"
                            />
                            <div className="absolute right-0 top-10 z-50 w-[184px] rounded-2xl border border-white/10 bg-slate-950/95 p-2 shadow-app-soft backdrop-blur">
                              {!canChangeColor ? (
                                <div className="rounded-xl px-3 py-2 text-xs text-slate-300">
                                  Only this user (or admin) can change the label color.
                                </div>
                              ) : (
                                <div className="grid grid-cols-6 gap-2 p-1">
                                  {USER_COLOR_PALETTE.map((c) => {
                                    const isSelected = c === color
                                    return (
                                      <button
                                        key={`${u.id}-${c}`}
                                        type="button"
                                        onClick={() => {
                                          setUserLabelColor(u.id, c)
                                          setOpenMenuForUserId(null)
                                        }}
                                        className="relative h-6 w-6 rounded-full ring-1 ring-white/10 transition hover:ring-white/25"
                                        style={{ backgroundColor: c }}
                                        aria-label="Set label color"
                                        title="Set label color"
                                      >
                                        {isSelected && (
                                          <span className="absolute inset-0 flex items-center justify-center text-white">
                                            <FiCheck className="text-sm" />
                                          </span>
                                        )}
                                      </button>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </aside>

        {/* Main grid */}
        {viewMode === 'week' ? (
          <section className="ui-card overflow-hidden p-0">
            {/* Mobile agenda (Google Calendar-like fallback) */}
            <div className="sm:hidden">
              <div className="border-b border-white/10 bg-app-surface/60 px-4 py-3">
                <p className="text-xs font-semibold text-slate-300">Agenda</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Tap a meeting to view details. Use Create to add.</p>
              </div>
              <div className="divide-y divide-white/10">
                {days.map((d) => {
                  const isToday = sameDay(d, new Date(nowTick))
                  const dayEvents = visibleEvents
                    .filter((ev) => sameDay(new Date(ev.starts_at), d))
                    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
                  return (
                    <div key={d.toISOString()} className="px-4 py-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className={`text-xs font-semibold ${isToday ? 'text-emerald-200' : 'text-slate-200'}`}>
                            {d.toLocaleDateString(undefined, { weekday: 'long' })}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openCreateAt(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0, 0))}
                          className="rounded-full border border-white/10 bg-slate-950/35 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/5"
                        >
                          + Add
                        </button>
                      </div>

                      <div className="mt-3 space-y-2">
                        {dayEvents.length === 0 ? (
                          <p className="text-xs text-slate-500">No meetings</p>
                        ) : (
                          dayEvents.map((ev) => {
                            const s = new Date(ev.starts_at)
                            const e = new Date(ev.ends_at)
                            const evColor = userColors[ev.created_by] ?? colorForUser(ev.created_by)
                            const by = firstNameOnly(ev.created_by_name)
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => openEvent(ev)}
                                className="flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-slate-950/25 px-3 py-2 text-left transition hover:bg-white/5"
                              >
                                <span className="mt-1 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: evColor }} />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-semibold text-slate-100">{ev.title}</p>
                                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                                    {s.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}–{e.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{by ? ` · ${by}` : ''}
                                  </p>
                                </div>
                              </button>
                            )
                          })
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Desktop/week grid */}
            <div ref={scrollRef} className="hidden max-h-[72vh] overflow-auto app-scrollbar sm:block">
              {/* Sticky header (keeps perfect column alignment even with scrollbar) */}
              <div className="sticky top-0 z-20 grid grid-cols-[56px_1fr] border-b border-white/10 bg-app-surface/60 backdrop-blur">
                <div className="h-14 border-r border-white/10" />
                <div className="grid h-14 grid-cols-7">
                  {days.map((d) => {
                    const isToday = sameDay(d, new Date())
                    return (
                      <div key={d.toDateString()} className="flex items-center justify-center border-l border-white/10">
                        <div className="text-center">
                          <p
                            className={`text-[11px] font-semibold uppercase tracking-wide ${
                              isToday ? 'text-emerald-200' : 'text-slate-400'
                            }`}
                          >
                            {d.toLocaleDateString(undefined, { weekday: 'short' })}
                          </p>
                          <p className={`mt-0.5 text-sm font-semibold ${isToday ? 'text-emerald-100' : 'text-white'}`}>
                            {d.getDate()}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-[56px_1fr]">
                {/* Time gutter */}
                <div className="relative border-r border-white/10 bg-app-surface/35">
                  {Array.from({ length: 24 }, (_, h) => (
                    <div
                      key={h}
                      className="relative pr-2 text-right text-[10px] text-slate-500"
                      style={{ height: HOUR_HEIGHT }}
                    >
                      <span className="absolute right-2 top-[-6px]">
                        {h === 0 ? '' : new Date(0, 0, 0, h).toLocaleTimeString([], { hour: 'numeric' })}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Day columns */}
                <div className="grid grid-cols-7">
                  {days.map((d) => {
                    const dayStart = startOfDay(d)
                    const dayKey = dayStart.toDateString()
                    const dayEvents = positionedByDayKey.get(dayKey) ?? []
                    const isToday = sameDay(d, new Date(nowTick))
                    const now = new Date(nowTick)
                    const nowMinutes = isToday ? now.getHours() * 60 + now.getMinutes() : 0
                    const nowTop = nowMinutes * PX_PER_MIN
                    return (
                      <div
                        key={dayKey}
                        className="relative border-l border-white/10"
                        style={{ height: 24 * HOUR_HEIGHT }}
                        onDoubleClick={(e) => {
                          const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
                          const y = e.clientY - rect.top
                          const minutes = Math.max(0, Math.min(24 * 60 - 1, y / PX_PER_MIN))
                          const clicked = new Date(dayStart)
                          clicked.setMinutes(minutes, 0, 0)
                          openCreateAt(clicked)
                        }}
                        title="Double-click to create"
                      >
                        {/* hour lines */}
                        {Array.from({ length: 24 }, (_, h) => (
                          <div
                            key={h}
                            className="absolute left-0 right-0 border-t border-white/10"
                            style={{ top: h * HOUR_HEIGHT }}
                          />
                        ))}

                        {dayEvents.map((ev) => {
                          const s = new Date(ev.starts_at)
                          const e = new Date(ev.ends_at)
                          const colW = 100 / Math.max(1, ev.colSpan)
                          const left = ev.col * colW
                          const width = colW
                          const evColor = userColors[ev.created_by] ?? colorForUser(ev.created_by)
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => openEvent(ev)}
                              className="absolute overflow-hidden rounded-lg border text-left text-[11px] shadow-sm transition focus:outline-none focus:ring-2"
                              style={{
                                top: ev.top,
                                height: ev.height,
                                left: `calc(${left}% + 2px)`,
                                width: `calc(${width}% - 4px)`,
                                backgroundColor: `${evColor}2A`,
                                borderColor: `${evColor}55`,
                                color: '#eef2ff',
                                boxShadow: '0 1px 0 rgba(0,0,0,0.2)',
                              }}
                            >
                              <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: evColor }} />
                              <div className="pl-2.5 pr-2 py-1">
                                <p className="truncate font-semibold">{ev.title}</p>
                                <p className="mt-0.5 truncate text-[10px] text-white/80">
                                  {s.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}–{e.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{firstNameOnly(ev.created_by_name) ? ` · ${firstNameOnly(ev.created_by_name)}` : ''}
                                </p>
                              </div>
                            </button>
                          )
                        })}

                        {isToday && (
                          <div className="pointer-events-none absolute left-0 right-0" style={{ top: nowTop }}>
                            <div className="relative">
                              <div className="absolute -left-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-red-500" />
                              <div className="h-[2px] w-full bg-red-500" />
                            </div>
                          </div>
                        )}

                        {loading && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/10">
                            <p className="text-xs text-slate-300">Loading…</p>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="ui-card overflow-hidden p-0">
            <div className="border-b border-white/10 bg-app-surface/60 px-4 py-3">
              <div className="grid grid-cols-7 gap-2 text-[11px] font-semibold text-slate-400">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((x) => (
                  <div key={x} className="text-center">
                    {x}
                  </div>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto app-scrollbar">
              <div className="min-w-[720px]">
                <div className="grid grid-cols-7">
                  {monthGridDays.map((d) => {
                    const inMonth = d.getMonth() === monthAnchor.getMonth()
                    const isToday = sameDay(d, new Date(nowTick))
                    const dayEvents = visibleEvents.filter((ev) => sameDay(new Date(ev.starts_at), d))
                    const show = dayEvents.slice(0, 3)
                    const more = Math.max(0, dayEvents.length - show.length)
                    return (
                      <div
                        key={d.toISOString()}
                        className={`min-h-[110px] border-b border-l border-white/10 p-2 ${!inMonth ? 'bg-slate-950/20 opacity-70' : ''}`}
                        onDoubleClick={() => {
                          setViewMode('week')
                          setWeekStart(startOfWeekMonday(d))
                        }}
                        title="Double-click to open week"
                      >
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode('week')
                              setWeekStart(startOfWeekMonday(d))
                            }}
                            className={`h-7 w-7 rounded-full text-xs font-semibold transition ${
                              isToday
                                ? 'bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/30'
                                : 'text-slate-200 hover:bg-white/5'
                            }`}
                          >
                            {d.getDate()}
                          </button>
                          <button
                            type="button"
                            onClick={() => openCreateAt(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0, 0))}
                            className="rounded-full px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:bg-white/5"
                          >
                            + Add
                          </button>
                        </div>
                        <div className="mt-2 space-y-1">
                          {show.map((ev) => {
                            const evColor = userColors[ev.created_by] ?? colorForUser(ev.created_by)
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => openEvent(ev)}
                                className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-left text-[11px] text-slate-100 hover:bg-white/10"
                              >
                                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: evColor }} />
                                <span className="truncate font-semibold">{ev.title}</span>
                              </button>
                            )
                          })}
                          {more > 0 && <p className="text-[11px] text-slate-400">+{more} more</p>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={closeModal}
        eyebrow="Calendar"
        title={selectedEvent ? (editing ? 'Edit meeting' : 'Meeting details') : 'New meeting'}
        description="This will be visible to all signed-in users."
      >
        <div className="grid gap-3">
          <label className="text-xs font-medium text-slate-300">
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={Boolean(selectedEvent && !editing)}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-slate-300">
            Meeting link
            <input
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              disabled={Boolean(selectedEvent && !editing)}
              placeholder="https://meet.google.com/..."
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-slate-300">
            Description
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={Boolean(selectedEvent && !editing)}
              rows={3}
              className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </label>
          <label className="text-xs font-medium text-slate-300">
            Related application (optional)
            <div className="mt-2 space-y-2">
              {relatedApplicationId && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/30 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-100">
                      {relatedApplicationLabel || 'Selected application'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">Linked</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRelatedSearch('')
                        setRelatedResults([])
                      }}
                      disabled={Boolean(selectedEvent && !editing)}
                      className="rounded-full border border-white/10 px-3 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRelatedApplicationId('')
                        setRelatedApplicationLabel('')
                        setRelatedSearch('')
                        setRelatedResults([])
                      }}
                      disabled={Boolean(selectedEvent && !editing)}
                      className="rounded-full border border-rose-400/35 px-3 py-1 text-[11px] font-semibold text-rose-200 transition hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              <div className="relative">
                <FiSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-500" />
                <input
                  value={relatedSearch}
                  onChange={(e) => setRelatedSearch(e.target.value)}
                  disabled={Boolean(selectedEvent && !editing)}
                  placeholder="Search applied jobs (company, title, save name)…"
                  className="w-full rounded-2xl border border-white/10 bg-slate-900/60 py-2.5 pl-11 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              {relatedApplicationId ? null : (
                relatedSearch.trim().length < 2 ? (
                  <div className="px-1 text-[11px] text-slate-500">
                    Type at least 2 characters to search your applied jobs.
                  </div>
                ) : (
                  <div className="max-h-28 overflow-y-auto rounded-2xl border border-white/10 bg-slate-950/30 p-1 app-scrollbar overflow-x-hidden">
                    {relatedLoading ? (
                      <div className="px-3 py-2 text-xs text-slate-400">Searching…</div>
                    ) : relatedResults.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-500">No matching applications.</div>
                    ) : (
                      relatedResults.map((row) => {
                        const company = (row.company_name ?? '').trim() || 'Company'
                        const titleValue = (row.job_title ?? '').trim() || 'Role'
                        const label = `${company} · ${titleValue}`
                        return (
                          <button
                            key={row.id}
                            type="button"
                            disabled={Boolean(selectedEvent && !editing)}
                            onClick={() => {
                              setRelatedApplicationId(row.id)
                              setRelatedApplicationLabel(label)
                              setRelatedSearch('')
                              setRelatedResults([])
                            }}
                            className="flex w-full min-w-0 items-start justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs text-slate-200 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50"
                            title={label}
                          >
                            <div className="min-w-0 overflow-hidden">
                              <p className="truncate font-semibold text-slate-100">{label}</p>
                            </div>
                            <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                              Select
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>
                )
              )}
            </div>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-300">
              Start
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                disabled={Boolean(selectedEvent && !editing)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-slate-300">
              End
              <input
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                disabled={Boolean(selectedEvent && !editing)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          {selectedEvent && (
            <div className="mr-auto text-xs text-slate-400">
              Created by <span className="font-semibold text-slate-200">{firstNameOnly(selectedEvent.created_by_name)}</span>
              {!editing && meetingLink.trim() && (
                <>
                  {' '}
                  ·{' '}
                  <a
                    href={meetingLink.trim()}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-indigo-200 hover:text-indigo-100"
                  >
                    Open link
                  </a>
                </>
              )}
              {!editing && relatedApplicationId.trim() && (
                <>
                  {' '}
                  ·{' '}
                  {canOpenRelatedJob ? (
                    <Link
                      to={`/applied-history/${relatedApplicationId.trim()}`}
                      className="font-semibold text-indigo-200 hover:text-indigo-100"
                    >
                      Go to the job
                    </Link>
                  ) : (
                    <span
                      className="font-semibold text-slate-500"
                      title="You can only open your own jobs."
                    >
                      Go to the job (disabled)
                    </span>
                  )}
                </>
              )}
            </div>
          )}
          <button type="button" onClick={closeModal} className="ui-btn-ghost">
            Cancel
          </button>
          {selectedEvent ? (
            editing ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false)
                    setTitle(selectedEvent.title)
                    setStartLocal(toDateTimeLocalValue(new Date(selectedEvent.starts_at)))
                    setEndLocal(toDateTimeLocalValue(new Date(selectedEvent.ends_at)))
                  }}
                  className="ui-btn-ghost"
                >
                  Discard
                </button>
                <button type="button" onClick={saveEdit} className="ui-btn-primary" disabled={!canEditSelected}>
                  Save
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="ui-btn-primary"
                  disabled={!canEditSelected}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={removeSelected}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-400/30 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!canEditSelected}
                >
                  Delete
                </button>
              </>
            )
          ) : (
            <button type="button" onClick={createEvent} className="ui-btn-primary">
              Create
            </button>
          )}
        </div>
      </Modal>
    </div>
  )
}

