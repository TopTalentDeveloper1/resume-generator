import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  FiDownload,
  FiFileText,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiZap,
  FiTrash2,
} from 'react-icons/fi'
import { MdDragIndicator } from 'react-icons/md'
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  TabStopType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { useAuth } from '@/hooks/useAuth'
import { CustomSelect } from '@/shared/ui/CustomSelect'
import LoadingSpinner from '@/shared/ui/LoadingSpinner'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabaseClient'
import {
  fetchAppliedJobCompanyNameSuggestions,
  fetchAppliedJobTitleSuggestionsForCompany,
  insertAppliedJob,
  updateAppliedJob,
} from '@/lib/supabase/repositories'
import { buildResumePdfBlob } from '@/lib/resumePdf'
import { getResumeTheme } from '@/lib/resumeStyles'
import {
  getResumeHeaderLayout,
} from '@/lib/resumeLayouts'
import {
  buildResumeUserMessage,
  isResumeJobTypeId,
  RESUME_JOB_TYPE_OPTIONS,
  RESUME_SYSTEM_PROMPT,
  type ResumeJobTypeId,
} from '@/lib/resumeGenerationPrompts'

type WorkHistoryItem = {
  id: string
  company: string
  title: string
  start: string
  end: string
  workMode?: 'remote' | 'hybrid' | 'onsite' | null
  location: string
  bullets: string[]
}

type EducationItem = {
  id: string
  school: string
  degree: string
  field: string
  start: string
  end: string
  location: string
}

type ResumeDraft = {
  summary: string
  skills: string[]
  // Optional display lines for grouped skills like "Frontend: React, Vue"
  skillDisplayLines?: string[]
  // JD technologies without candidate evidence. Shown as a gap report, never exported as resume skills.
  skillGaps?: string[]
  workHistory: WorkHistoryItem[]
  education: EducationItem[]
  coverLetter: string
}

type SavedFiles = {
  folderName: string
}

const formatMonth = (value?: string | null) => {
  if (!value) return ''
  if (/^\d{4}-\d{2}$/.test(value)) return value
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(0, 7)
  return value
}

const monthToLabel = (value?: string) => {
  if (!value) return ''
  const [year, month] = value.split('-')
  if (!year || !month) return value
  const date = new Date(Number(year), Number(month) - 1)
  return date.toLocaleString('en-US', { month: 'short', year: 'numeric' })
}

const workModeLabel = (value?: WorkHistoryItem['workMode']) => {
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

const buildCoverLetter = (name: string, role: string, location: string) => {
  const fullName = name.trim() || 'Candidate'
  const headline = role.trim() || 'professional'
  const city = location.trim() || 'your area'
  return `Hello Hiring Team,\n\nI’m ${fullName}, a ${headline} based in ${city}. I’m excited to share my resume for your review. My background includes delivering measurable results, collaborating across teams, and building solutions that drive impact.\n\nI’d love the opportunity to contribute to your organization. Thank you for your time and consideration.\n\nSincerely,\n${fullName}`
}

const buildInitialDraft = (
  _profile: ReturnType<typeof useAuth>['profile'],
  companies: ReturnType<typeof useAuth>['companies'],
  educations: ReturnType<typeof useAuth>['educations'],
): ResumeDraft => {
  return {
    summary: '',
    skills: [],
    workHistory: (companies ?? []).map((company) => ({
      id: company.id ?? `${company.company_name}-${company.start_date ?? ''}`,
      company: company.company_name ?? '',
      title: company.title ?? '',
      start: formatMonth(company.start_date),
      end: company.is_current ? 'Present' : formatMonth(company.end_date),
      workMode: company.work_mode ?? null,
      location: company.location ?? '',
      bullets: [],
    })),
    education: (educations ?? []).map((education) => ({
      id: education.id ?? `${education.school_name}-${education.start_date ?? ''}`,
      school: education.school_name ?? '',
      degree: education.degree ?? '',
      field: education.field_of_study ?? '',
      start: formatMonth(education.start_date),
      end: education.is_current ? 'Present' : formatMonth(education.end_date),
      location: education.location ?? '',
    })),
    coverLetter: '',
  }
}

const buildMockResume = (prev: ResumeDraft, profile: ReturnType<typeof useAuth>['profile']): ResumeDraft => {
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
  const role = profile?.role_title?.trim() || 'Full Stack Engineer'
  const location = profile?.location?.trim() || 'Remote'
  const summary = `Full-stack engineer specializing in product delivery, modern web architecture, and scalable APIs. Known for translating ambiguous requirements into reliable releases, improving performance, and mentoring teams while maintaining strong UX, accessibility, and measurable business impact.`
  const skills = [
    'React',
    'TypeScript',
    'Node.js',
    'PostgreSQL',
    'REST APIs',
    'GraphQL',
    'AWS',
    'CI/CD',
  ]
  const defaultBullets = (title: string, company: string) => [
    `Led end-to-end delivery for ${company} as ${title}, aligning product, design, and engineering to ship reliable features that improved activation, retention, and accessibility while meeting aggressive launch timelines.`,
    `Designed scalable APIs and data models that reduced latency and error rates, introducing caching, pagination, and observability practices that kept services stable under peak load and rapid growth conditions.`,
    `Built responsive React interfaces with TypeScript, component libraries, and testing, raising UI quality, performance, and accessibility scores while simplifying maintenance through shared patterns and documentation.`,
    `Partnered with stakeholders to translate ambiguous requirements into clear milestones, writing technical specs, estimating effort, and managing risks so delivery stayed predictable and aligned with business outcomes.`,
    `Automated CI/CD pipelines and infrastructure checks to accelerate releases, improve rollback safety, and shorten feedback loops, enabling the team to ship small, frequent improvements with confidence.`,
    `Implemented security and privacy best practices, including input validation, auth flows, and data governance, ensuring compliance while protecting customer information across internal tools and public-facing experiences.`,
    `Mentored engineers through code reviews, pairing, and architecture sessions, fostering stronger engineering standards, knowledge sharing, and a culture of ownership and continuous improvement.`,
    `Tracked impact with analytics dashboards and experiment frameworks, using data to refine features, prioritize backlog items, and communicate results clearly to leadership and cross-functional partners.`,
  ]

  return {
    ...prev,
    summary,
    skills,
    coverLetter: prev.coverLetter?.trim() || buildCoverLetter(fullName, role, location),
    workHistory: prev.workHistory.map((item) => ({
      ...item,
      bullets: defaultBullets(item.title || 'role', item.company || 'team'),
    })),
  }
}

const sanitizeFilePart = (value: string, fallback: string) => {
  const sanitized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  return sanitized || fallback
}

const buildCandidateFullName = (profile: ReturnType<typeof useAuth>['profile']) =>
  [profile?.first_name, profile?.middle_name, profile?.last_name]
    .filter((value): value is string => Boolean(value && value.trim()))
    .join(' ')
    .trim()

const buildFileNames = (
  profile: ReturnType<typeof useAuth>['profile'],
  companyName: string,
  role?: string,
): SavedFiles => {
  const fullNameSlug = sanitizeFilePart(buildCandidateFullName(profile), 'candidate')
  const roleSlug = sanitizeFilePart(role ?? profile?.role_title ?? '', 'role')
  const companySlug = sanitizeFilePart(companyName ?? '', 'company')
  const baseName = `${fullNameSlug}_${roleSlug}_${companySlug}`
  return {
    folderName: baseName,
  }
}

/** Lines used in DOCX/PDF “Technical skills” — matches `skillDisplayLines` when set, else derived from `skills`. */
const getResumeTechnicalSkillDisplayLines = (d: ResumeDraft): string[] => {
  if (Array.isArray(d.skillDisplayLines) && d.skillDisplayLines.length > 0) {
    return d.skillDisplayLines
  }
  const rawSkills = d.skills.map((s) => s.trim()).filter(Boolean)
  const categoryMap: Record<string, string[]> = {}
  const uncategorized: string[] = []
  for (const s of rawSkills) {
    const parts = s.split(':').map((p) => p.trim()).filter(Boolean)
    if (parts.length >= 2) {
      const category = parts[0]
      const item = parts.slice(1).join(':')
      categoryMap[category] = categoryMap[category] ?? []
      if (!categoryMap[category].includes(item)) categoryMap[category].push(item)
    } else if (!uncategorized.includes(s)) {
      uncategorized.push(s)
    }
  }
  const fromCategories = [
    ...Object.keys(categoryMap).map((cat) => `${cat}: ${categoryMap[cat].join(', ')}`),
    ...uncategorized,
  ]
  return fromCategories.length > 0 ? fromCategories : rawSkills
}

/** Flat skill tokens for highlighting / DB — keeps `skills` in sync when editing display lines. */
const flattenSkillsFromSkillDisplayLines = (lines: string[]): string[] => {
  const out: string[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const idx = trimmed.indexOf(':')
    const rest = idx >= 0 ? trimmed.slice(idx + 1) : trimmed
    for (const part of rest.split(',').map((s) => s.trim()).filter(Boolean)) {
      const k = part.toLowerCase()
      if (!seen.has(k)) {
        seen.add(k)
        out.push(part)
      }
    }
  }
  return out
}

const getResumeSkillFlatKeywords = (d: ResumeDraft, displayLines: string[]): string[] => {
  if (Array.isArray(d.skillDisplayLines) && d.skillDisplayLines.length > 0) {
    return displayLines
      .map((line) => line.split(':').slice(1).join(':'))
      .map((s) => s.split(',').map((p) => p.trim()).filter(Boolean))
      .flat()
  }
  const rawSkills = d.skills.map((s) => s.trim()).filter(Boolean)
  const categoryMap: Record<string, string[]> = {}
  for (const s of rawSkills) {
    const parts = s.split(':').map((p) => p.trim()).filter(Boolean)
    if (parts.length >= 2) {
      const category = parts[0]
      const item = parts.slice(1).join(':')
      categoryMap[category] = categoryMap[category] ?? []
      if (!categoryMap[category].includes(item)) categoryMap[category].push(item)
    }
  }
  return Array.from(new Set(rawSkills.concat(...Object.values(categoryMap))))
}

const SkillResumeLineReadOnly = ({ line }: { line: string }) => {
  const i = line.indexOf(':')
  if (i === -1) {
    return <span className="text-slate-100">{line}</span>
  }
  return (
    <span className="text-sm leading-relaxed text-slate-200">
      <span className="font-semibold text-white">{line.slice(0, i + 1)}</span>
      {line.slice(i + 1)}
    </span>
  )
}

type SortableSkillLineRowProps = {
  id: string
  line: string
  index: number
  onLineChange: (index: number, value: string) => void
  onRemove: (index: number) => void
}

function SortableSkillLineRow({ id, line, index, onLineChange, onRemove }: SortableSkillLineRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 2 : undefined,
  }
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex flex-col gap-2 rounded-2xl border border-white/10 bg-slate-900/60 p-3 sm:flex-row sm:items-center sm:gap-3 ${
        isDragging ? 'border-indigo-400/50 shadow-lg ring-1 ring-indigo-400/25' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-slate-950/40 px-2 py-1.5">
        <button
          type="button"
          className="flex shrink-0 items-center justify-center cursor-grab touch-manipulation rounded-md border border-white/10 bg-slate-900/50 p-1 text-slate-500 transition hover:border-indigo-400/40 hover:text-indigo-200 active:cursor-grabbing"
          aria-label="Drag to reorder skill line"
          title="Drag to reorder"
          {...attributes}
          {...listeners}
        >
          <MdDragIndicator className="h-4 w-4" />
        </button>
        <span className="text-base leading-none text-indigo-200">•</span>
        <input
          value={line}
          onChange={(event) => onLineChange(index, event.target.value)}
          placeholder="Category: item1, item2"
          className="min-w-0 flex-1 bg-transparent px-2 py-1 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
      </div>
      <div className="flex shrink-0 items-center justify-end">
        <button
          type="button"
          title="Remove line"
          onClick={() => onRemove(index)}
          className="flex items-center justify-center rounded-lg border border-white/10 p-1.5 text-slate-400 transition hover:text-rose-300"
        >
          <FiTrash2 />
        </button>
      </div>
    </li>
  )
}

type SortableBulletRowProps = {
  id: string
  bullet: string
  bulletIndex: number
  companyIndex: number
  onBulletChange: (companyIndex: number, bulletIndex: number, value: string) => void
  onRemove: (companyIndex: number, bulletIndex: number) => void
}

function SortableBulletRow({
  id,
  bullet,
  bulletIndex,
  companyIndex,
  onBulletChange,
  onRemove,
}: SortableBulletRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 2 : undefined,
  }
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 ${isDragging ? 'z-[2]' : ''}`}
    >
      <div
        className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-slate-950/40 px-2 py-1.5 ${
          isDragging ? 'border-indigo-400/50 shadow-md ring-1 ring-indigo-400/20' : ''
        }`}
      >
        <button
          type="button"
          className="flex shrink-0 items-center justify-center cursor-grab touch-manipulation rounded-md border border-white/10 bg-slate-900/50 p-1 text-slate-500 transition hover:border-indigo-400/40 hover:text-indigo-200 active:cursor-grabbing"
          aria-label="Drag to reorder bullet"
          title="Drag to reorder"
          {...attributes}
          {...listeners}
        >
          <MdDragIndicator className="h-4 w-4" />
        </button>
        <span className="text-base leading-none text-indigo-200">•</span>
        <input
          value={bullet}
          onChange={(event) => onBulletChange(companyIndex, bulletIndex, event.target.value)}
          placeholder="Result + metric (one line)"
          className="min-w-0 flex-1 bg-transparent px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
      </div>
      <button
        type="button"
        onClick={() => onRemove(companyIndex, bulletIndex)}
        className="flex shrink-0 items-center justify-center rounded-lg border border-white/10 p-1.5 text-slate-400 transition hover:text-rose-300"
        title="Remove bullet"
      >
        <FiTrash2 />
      </button>
    </div>
  )
}

export default function ResumeBuilder() {
  const { profile, companies, educations } = useAuth()
  const baseDraft = useMemo(
    () => buildInitialDraft(profile, companies, educations),
    [profile, companies, educations],
  )
  const [draft, setDraft] = useState<ResumeDraft>(baseDraft)
  const [isDraftDirty, setIsDraftDirty] = useState(false)
  const [notes, setNotes] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatingTokens, setGeneratingTokens] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const lastSavedAppliedJobFingerprintRef = useRef<string | null>(null)
  const [companySuggestions, setCompanySuggestions] = useState<string[]>([])
  const [companySuggestOpen, setCompanySuggestOpen] = useState(false)
  const [companySuggestActiveIndex, setCompanySuggestActiveIndex] = useState(-1)
  const companySuggestCloseTimerRef = useRef<number | null>(null)
  const [titleSuggestions, setTitleSuggestions] = useState<string[]>([])
  const [titleSuggestOpen, setTitleSuggestOpen] = useState(false)
  const [titleSuggestActiveIndex, setTitleSuggestActiveIndex] = useState(-1)
  const titleSuggestCloseTimerRef = useRef<number | null>(null)
  // skillInput removed: technical skills now uses bullet-style “+ Add skill line”
  const [downloadHandle, setDownloadHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [downloadHandleName, setDownloadHandleName] = useState<string | null>(null)
  // File System Access API is only available in Chrome/Edge — detect once at mount
  const isFsApiSupported = typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  const [resumeJobType, setResumeJobType] = useState<ResumeJobTypeId>('default')
  const [customPromptInstructions, setCustomPromptInstructions] = useState('')
  const isCustomPromptEnabled = resumeJobType === 'custom'

  const resumeSkillLines = useMemo(
    () => getResumeTechnicalSkillDisplayLines(draft),
    [draft.skills, draft.skillDisplayLines],
  )
  const usesGroupedSkillLines = Boolean(draft.skillDisplayLines?.length)
  const showResumeSkillsReadOnly =
    !usesGroupedSkillLines &&
    resumeSkillLines.length > 0 &&
    resumeSkillLines.some((line) => line.includes(':'))

  const hasAnyWorkBullets = useMemo(
    () =>
      (draft.workHistory ?? []).some((w) =>
        (w.bullets ?? []).some((b) => Boolean((b ?? '').trim())),
      ),
    [draft.workHistory],
  )

  const hasResumeContent = Boolean(
    draft.summary.trim() ||
      (draft.skillDisplayLines ?? []).some((l) => l.trim()) ||
      resumeSkillLines.some((l) => l.trim()) ||
      hasAnyWorkBullets ||
      draft.coverLetter.trim(),
  )

  const buildResumeSnapshotForSave = (d: ResumeDraft) => ({
    summary: d.summary,
    skills: d.skills,
    ...(d.skillDisplayLines && d.skillDisplayLines.length > 0 ? { skillDisplayLines: d.skillDisplayLines } : {}),
    ...(d.skillGaps && d.skillGaps.length > 0 ? { skillGaps: d.skillGaps } : {}),
    workHistory: d.workHistory,
    education: d.education,
    coverLetter: d.coverLetter,
  })

  const buildAppliedJobSaveFingerprint = (opts: {
    profileId: string
    companyName: string
    jobTitle: string
    jobDescription: string
    draft: ResumeDraft
  }) =>
    JSON.stringify({
      profile_id: opts.profileId,
      company_name: opts.companyName.trim() || null,
      job_title: opts.jobTitle.trim() || null,
      job_description: opts.jobDescription.trim(),
      skills: opts.draft.skills,
      resume_snapshot: buildResumeSnapshotForSave(opts.draft),
    })

  const currentAppliedJobFingerprint = useMemo(
    () =>
      profile?.id
        ? buildAppliedJobSaveFingerprint({
            profileId: profile.id,
            companyName,
            jobTitle,
            jobDescription: notes,
            draft,
          })
        : null,
    [profile?.id, companyName, jobTitle, notes, draft],
  )

  const isSyncedWithLastSave =
    lastSavedAppliedJobFingerprintRef.current != null &&
    currentAppliedJobFingerprint === lastSavedAppliedJobFingerprintRef.current

  const canDownloadResume =
    (isFsApiSupported ? Boolean(downloadHandle) : true) &&
    hasResumeContent &&
    !isSaving &&
    !isGenerating &&
    isSyncedWithLastSave

  useEffect(() => {
    if (lastSavedAppliedJobFingerprintRef.current == null) return
    if (currentAppliedJobFingerprint !== lastSavedAppliedJobFingerprintRef.current) {
      setIsSaved(false)
    }
  }, [currentAppliedJobFingerprint])

  useEffect(() => {
    const profileId = profile?.id
    if (!profileId) {
      setCompanySuggestions([])
      return
    }
    let cancelled = false
    ;(async () => {
      const { data, error } = await fetchAppliedJobCompanyNameSuggestions(supabase, { profileId })
      if (cancelled) return
      if (error) {
        setCompanySuggestions([])
        return
      }
      const seen = new Set<string>()
      const names: string[] = []
      for (const row of data ?? []) {
        const raw = (row as unknown as { company_name?: string | null }).company_name ?? null
        const trimmed = (raw ?? '').trim()
        if (!trimmed) continue
        const key = trimmed.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        names.push(trimmed)
        if (names.length >= 40) break
      }
      setCompanySuggestions(names)
    })()
    return () => {
      cancelled = true
    }
  }, [profile?.id])

  useEffect(() => {
    const profileId = profile?.id
    const company = companyName.trim()
    if (!profileId || !company) {
      setTitleSuggestions([])
      return
    }
    let cancelled = false
    ;(async () => {
      const { data, error } = await fetchAppliedJobTitleSuggestionsForCompany(supabase, {
        profileId,
        companyName: company,
      })
      if (cancelled) return
      if (error) {
        setTitleSuggestions([])
        return
      }
      const seen = new Set<string>()
      const titles: string[] = []
      for (const row of data ?? []) {
        const raw = (row as unknown as { job_title?: string | null }).job_title ?? null
        const trimmed = (raw ?? '').trim()
        if (!trimmed) continue
        const key = trimmed.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        titles.push(trimmed)
        if (titles.length >= 30) break
      }
      setTitleSuggestions(titles)
    })()
    return () => {
      cancelled = true
    }
  }, [profile?.id, companyName])

  const filteredCompanySuggestions = useMemo(() => {
    const q = companyName.trim().toLowerCase()
    if (!q) return companySuggestions.slice(0, 10)
    return companySuggestions.filter((n) => n.toLowerCase().includes(q)).slice(0, 10)
  }, [companyName, companySuggestions])

  const filteredTitleSuggestions = useMemo(() => {
    const q = jobTitle.trim().toLowerCase()
    if (!q) return titleSuggestions.slice(0, 10)
    return titleSuggestions.filter((t) => t.toLowerCase().includes(q)).slice(0, 10)
  }, [jobTitle, titleSuggestions])

  useEffect(() => {
    setTitleSuggestActiveIndex(filteredTitleSuggestions.length > 0 ? 0 : -1)
  }, [jobTitle, filteredTitleSuggestions.length])

  useEffect(() => {
    setCompanySuggestActiveIndex(filteredCompanySuggestions.length > 0 ? 0 : -1)
  }, [companyName, filteredCompanySuggestions.length])

  const clearCompanySuggestCloseTimer = () => {
    if (companySuggestCloseTimerRef.current != null) {
      window.clearTimeout(companySuggestCloseTimerRef.current)
      companySuggestCloseTimerRef.current = null
    }
  }

  const scheduleCloseCompanySuggest = () => {
    clearCompanySuggestCloseTimer()
    companySuggestCloseTimerRef.current = window.setTimeout(() => {
      setCompanySuggestOpen(false)
      companySuggestCloseTimerRef.current = null
    }, 120)
  }

  const applyCompanySuggestion = (name: string) => {
    setCompanyName(name)
    setCompanySuggestOpen(false)
    markUnsaved()
  }

  const clearTitleSuggestCloseTimer = () => {
    if (titleSuggestCloseTimerRef.current != null) {
      window.clearTimeout(titleSuggestCloseTimerRef.current)
      titleSuggestCloseTimerRef.current = null
    }
  }

  const scheduleCloseTitleSuggest = () => {
    clearTitleSuggestCloseTimer()
    titleSuggestCloseTimerRef.current = window.setTimeout(() => {
      setTitleSuggestOpen(false)
      titleSuggestCloseTimerRef.current = null
    }, 120)
  }

  const applyTitleSuggestion = (title: string) => {
    setJobTitle(title)
    setTitleSuggestOpen(false)
    markUnsaved()
  }

  const [skillSortIds, setSkillSortIds] = useState<string[]>([])
  const [bulletSortIdsByCompany, setBulletSortIdsByCompany] = useState<Record<string, string[]>>({})

  const bulletStructureKey = useMemo(
    () => draft.workHistory.map((w) => `${w.id}:${w.bullets.length}`).join('|'),
    [draft.workHistory],
  )

  const newId = () => {
    try {
      // Some environments disable randomUUID on non-secure contexts; fallback to Math.random.
      return crypto.randomUUID()
    } catch {
      return `${Date.now()}-${Math.random().toString(16).slice(2)}`
    }
  }

  const ensureIdsLength = (prev: string[], targetLen: number) => {
    if (prev.length === targetLen) return prev
    if (prev.length > targetLen) return prev.slice(0, targetLen)
    return prev.concat(Array.from({ length: targetLen - prev.length }, () => newId()))
  }

  const skillEditorLines = useMemo(
    () => (draft.skillDisplayLines && draft.skillDisplayLines.length > 0 ? draft.skillDisplayLines : resumeSkillLines),
    [draft.skillDisplayLines, resumeSkillLines],
  )

  useEffect(() => {
    setSkillSortIds((prev) => ensureIdsLength(prev, skillEditorLines.length))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillEditorLines.length])

  useEffect(() => {
    setBulletSortIdsByCompany((prev) => {
      const next: Record<string, string[]> = {}
      for (const wh of draft.workHistory) {
        const prevRow = prev[wh.id]
        if (!prevRow || prevRow.length !== wh.bullets.length) {
          next[wh.id] = ensureIdsLength(prevRow ?? [], wh.bullets.length)
        } else {
          next[wh.id] = prevRow
        }
      }
      return next
    })
  }, [bulletStructureKey])

  const skillDnDSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const bulletDnDSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const getActiveResumeStyle = () => {
    const profileId = profile?.id
    if (!profileId) {
      return {
        theme: getResumeTheme(null),
        headerLayout: getResumeHeaderLayout(null),
      }
    }
    const storedThemeId = (() => {
      try {
        return localStorage.getItem(`resumeStyle:${profileId}`)
      } catch {
        return null
      }
    })()
    const storedHeaderLayoutId = (() => {
      try {
        return localStorage.getItem(`resumeHeaderLayout:${profileId}`)
      } catch {
        return null
      }
    })()
    return {
      theme: getResumeTheme(storedThemeId),
      headerLayout: getResumeHeaderLayout(storedHeaderLayoutId),
    }
  }

  // IndexedDB helpers to persist FileSystemDirectoryHandle (structuredClone-capable in supporting browsers)
  const IDB_DB = 'resume-generator-handles'
  const IDB_STORE = 'handles'

  const saveHandleToIDB = async (handle: FileSystemDirectoryHandle) => {
    return new Promise<void>((resolve, reject) => {
      const req = indexedDB.open(IDB_DB, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE)
      }
      req.onsuccess = () => {
        const db = req.result
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite')
          tx.objectStore(IDB_STORE).put(handle, 'download')
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        } catch (err) {
          db.close()
          reject(err)
        }
      }
      req.onerror = () => reject(req.error)
    })
  }

  const getHandleFromIDB = async (): Promise<FileSystemDirectoryHandle | null> => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_DB, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE)
      }
      req.onsuccess = () => {
        const db = req.result
        try {
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.close()
            resolve(null)
            return
          }
          const tx = db.transaction(IDB_STORE, 'readonly')
          const getReq = tx.objectStore(IDB_STORE).get('download')
          getReq.onsuccess = () => {
            const res = getReq.result ?? null
            db.close()
            resolve(res)
          }
          getReq.onerror = () => reject(getReq.error)
        } catch (err) {
          db.close()
          reject(err)
        }
      }
      req.onerror = () => reject(req.error)
    })
  }

  const clearHandleFromIDB = async () => {
    return new Promise<void>((resolve, reject) => {
      const req = indexedDB.open(IDB_DB, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE)
      }
      req.onsuccess = () => {
        const db = req.result
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite')
          tx.objectStore(IDB_STORE).delete('download')
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        } catch (err) {
          db.close()
          reject(err)
        }
      }
      req.onerror = () => reject(req.error)
    })
  }

  // load persisted handle on mount (if available)
  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const saved = await getHandleFromIDB()
        if (mounted && saved) {
          setDownloadHandle(saved)
          // FileSystemDirectoryHandle typically has a 'name' property
          setDownloadHandleName((saved as unknown as { name?: string }).name ?? null)
        }
      } catch {
        // ignore
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  const chooseDownloadFolder = async () => {
    try {
      const win = window as unknown as { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> }
      if (win && typeof win.showDirectoryPicker === 'function') {
        const dir = await (win.showDirectoryPicker as unknown as () => Promise<FileSystemDirectoryHandle>)()
        await saveHandleToIDB(dir)
        setDownloadHandle(dir)
        const name = (dir as unknown as { name?: string }).name ?? null
        setDownloadHandleName(name)
        toast.success(name ? `Save location: ${name}` : 'Save location updated')
      }
    } catch {
      // user cancelled or not supported
    }
  }

  const clearSavedDownloadFolder = async () => {
    try {
      await clearHandleFromIDB()
    } catch {
      // ignore
    }
    setDownloadHandle(null)
    setDownloadHandleName(null)
    toast.success('Save location cleared')
  }

  const markUnsaved = () => {
    setIsSaved(false)
  }

  const updateDraft = (updater: (prev: ResumeDraft) => ResumeDraft) => {
    setDraft((prev) => updater(prev))
    setIsSaved(false)
    setIsDraftDirty(true)
  }

  const handleReset = () => {
    // Full session reset: draft + generation notes + layout picks on this page + DnD row ids.
    // (Download folder stays — it is a browser/OS preference, not part of the resume draft.)
    setIsGenerating(false)
    setDraft(baseDraft)
    setNotes('')
    setCompanyName('')
    setJobTitle('')
    setResumeJobType('default')
    setCustomPromptInstructions('')
    setSkillSortIds([])
    setBulletSortIdsByCompany(
      Object.fromEntries(baseDraft.workHistory.map((w) => [w.id, [] as string[]])),
    )
    setIsSaved(false)
    setIsDraftDirty(false)
    lastSavedAppliedJobFingerprintRef.current = null
  }

  useEffect(() => {
    if (!isDraftDirty) {
      setDraft(baseDraft)
    }
  }, [baseDraft, isDraftDirty])

  const handleGenerate = async () => {
    if (!companies || companies.length === 0) {
      const msg = 'Please add at least one company before generating.'
      toast.error(msg)
      return
    }

    if (!educations || educations.length === 0) {
      const msg = 'Please add at least one education entry before generating.'
      toast.error(msg)
      return
    }

    if (!companyName.trim()) {
      const msg = 'Please enter a company name before generating.'
      toast.error(msg)
      return
    }

    if (!jobTitle.trim()) {
      const msg = 'Please enter a job title before generating.'
      toast.error(msg)
      return
    }

    const jdLength = notes.trim().length
    if (jdLength < 100) {
      const msg = 'Job description must be at least 100 characters.'
      toast.error(msg)
      return
    }

    setIsGenerating(true)
    setGeneratingTokens(0)

    const apiKey = import.meta.env.VITE_OPENAI_API_KEY as string | undefined
    if (!apiKey) {
      const msg = 'Missing OpenAI API key. Please add it to your environment variables.'
      toast.error(msg)
      setIsGenerating(false)
      return
    }

    const model = (import.meta.env.VITE_OPENAI_MODEL as string | undefined) ?? 'gpt-4o-mini'
    const getYear = (value?: string) => {
      if (!value) return undefined
      const match = value.match(/\d{4}/)
      return match ? Number(match[0]) : undefined
    }
    const startYears = draft.workHistory
      .map((item) => getYear(item.start))
      .filter((year): year is number => typeof year === 'number')
    const endYears = draft.workHistory
      .map((item) => (item.end === 'Present' ? new Date().getFullYear() : getYear(item.end)))
      .filter((year): year is number => typeof year === 'number')
    const careerStartYear = startYears.length > 0 ? Math.min(...startYears) : undefined
    const careerEndYear = endYears.length > 0 ? Math.max(...endYears) : undefined
    const payload = {
      candidateName: buildCandidateFullName(profile),
      careerStartYear,
      careerEndYear,
      summary: draft.summary,
      skills: draft.skills,
      skillDisplayLines: draft.skillDisplayLines,
      skillGaps: draft.skillGaps,
      workHistory: draft.workHistory.map((item) => ({
        id: item.id,
        company: item.company,
        title: item.title,
        start: item.start,
        end: item.end,
        location: item.location,
        bullets: item.bullets,
      })),
      education: draft.education,
      notes,
    }

    try {
      const resolvedJobType: ResumeJobTypeId = isResumeJobTypeId(resumeJobType) ? resumeJobType : 'default'
      const userMessage = buildResumeUserMessage(
        JSON.stringify(payload),
        resolvedJobType,
        isCustomPromptEnabled ? customPromptInstructions : '',
      )
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 5000,
          response_format: { type: 'json_object' },
          stream: true,
          messages: [
            {
              role: 'system',
              content: RESUME_SYSTEM_PROMPT,
            },
            {
              role: 'user',
              content: userMessage,
            },
          ],
        }),
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => null)
        const message = errData?.error?.message ?? `OpenAI request failed (${response.status}).`
        throw new Error(message)
      }

      if (!response.body) throw new Error('No response body from OpenAI.')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let fullContent = ''
      let tokenCount = 0
      let buffer = '' // accumulates across chunk boundaries
      let finishReason: string | null = null

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        // Append decoded bytes to buffer before splitting — SSE lines can
        // be split across TCP chunks, so we must only process complete lines.
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? '' // last element may be incomplete — hold it

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try {
            const event = JSON.parse(data)
            const choice = event.choices?.[0]
            const delta = choice?.delta?.content
            if (choice?.finish_reason) finishReason = choice.finish_reason
            if (delta) {
              fullContent += delta
              tokenCount++
              if (tokenCount % 20 === 0) setGeneratingTokens(tokenCount)
            }
          } catch {
            // ignore malformed SSE lines
          }
        }
      }
      setGeneratingTokens(tokenCount)

      if (finishReason === 'length') {
        throw new Error('The generated resume exceeded the response limit. Please shorten the job description and try again.')
      }

      const parsed = JSON.parse(fullContent || '{}')
      if (import.meta.env.DEV) {
        console.log('[ResumeBuilder] OpenAI JSON response', parsed)
      }

      const valuesFromCategories = (value: unknown): string[] => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return []
        return Object.values(value as Record<string, unknown>)
          .filter((items): items is string[] => Array.isArray(items))
          .flat()
          .map((item) => String(item ?? '').trim())
          .filter(Boolean)
      }
      const claimedTechnologySkills = valuesFromCategories(parsed.claimedSkillsByCategory)
      const suggestedTechnologySkills = valuesFromCategories(parsed.suggestedSkillsByCategory)
      const accountedTechnologies = new Set(
        [...claimedTechnologySkills, ...suggestedTechnologySkills].map((item) => item.toLowerCase()),
      )
      const extractedTechnologies = Array.isArray(parsed.jobDescriptionTechnologies)
        ? parsed.jobDescriptionTechnologies.map((item: unknown) => String(item ?? '').trim()).filter(Boolean)
        : []
      const unaccountedTechnologies = extractedTechnologies.filter(
        (item: string) => !accountedTechnologies.has(item.toLowerCase()),
      )
      if (unaccountedTechnologies.length > 0) {
        throw new Error(
          `Generation omitted required job technologies: ${unaccountedTechnologies.join(', ')}. Please generate again.`,
        )
      }

      // helper to build display lines from categorized objects
      // Suggested technologies are gaps and must never be rendered as resume skills.
      const buildDisplayLinesFromCategories = (claimed: Record<string, string[]> = {}) =>
        Object.keys(claimed)
          .filter((k) => (claimed[k] ?? []).length > 0)
          .map((k) => {
            const claimedItems = (claimed[k] ?? []).map((s) => (s ?? '').trim()).filter(Boolean)
            const seen = new Set<string>()
            const merged: string[] = []
            for (const it of claimedItems) {
              const key = it.toLowerCase()
              if (!seen.has(key)) {
                seen.add(key)
                merged.push(it)
              }
            }
            return `${k}: ${merged.join(', ')}`
          })

      updateDraft((prev) => {
        // determine flattened claimed skills and optional display lines
        let flatSkills: string[] | undefined = undefined
        let skillDisplayLines: string[] | undefined = undefined

        if (parsed.claimedSkillsByCategory && typeof parsed.claimedSkillsByCategory === 'object') {
          // prefer categorized response
          const cat = parsed.claimedSkillsByCategory as Record<string, string[]>
          flatSkills = Array.from(new Set((Object.values(cat) ?? []).flat().map((s) => (s ?? '').trim()).filter(Boolean)))
          skillDisplayLines = buildDisplayLinesFromCategories(cat)
        } else if (Array.isArray(parsed.claimedSkills)) {
          // fallback: model returned flat claimedSkills
          flatSkills = parsed.claimedSkills.map((s: string) => (s ?? '').trim()).filter(Boolean)
        } else if (Array.isArray(parsed.skills)) {
          // legacy fallback
          flatSkills = parsed.skills.map((s: string) => (s ?? '').trim()).filter(Boolean)
        }

        // helper to sanitize text returned from the model
        const sanitizeText = (s: string) =>
          (s ?? '')
            .replace(/`+/g, '') // strip inline/backtick code markers
            .replace(/^\s+|\s+$/g, '')
            .replace(/\s+/g, ' ')

        // helper: infer seniority from title
        const inferSeniority = (title?: string) => {
          if (!title) return 'mid'
          const t = title.toLowerCase()
          if (/\b(intern|internship|junior|jr\.)\b/.test(t)) return 'junior'
          if (/\b(senior|sr\.|lead|principal|manager|director|vp|head|staff)\b/.test(t)) return 'senior'
          return 'mid'
        }

        // Keep enough bullets for keyword coverage while respecting the prompt's 6-10 range.
        const targetRangeFor = (seniority: string) => {
          switch (seniority) {
            case 'junior':
              return [6, 8]
            case 'senior':
              return [8, 10]
            default:
              return [7, 9]
          }
        }

        // Clean bullets returned by the AI — remove fragments before they reach the UI.
        // Fragments are produced when the model splits compound sentences ("Built and deployed X")
        // into separate array entries ("Built", "deployed X", "user experience.").
        // Three reliable signals identify a fragment:
        //   1. Starts with a lowercase letter — it is a sentence continuation, not a new bullet
        //   2. Under 6 words — single words or short phrases with no real content
        //   3. Is a substring of another bullet in the same array — the full version already exists
        const cleanBullets = (bullets: string[]): string[] => {
          const sanitized = bullets.map((b) => sanitizeText(b)).filter(Boolean)

          return sanitized.filter((b, _, arr) => {
            // signal 1: lowercase start = continuation fragment
            if (b[0] && /[a-z]/.test(b[0])) return false

            // signal 2: too short to be a real bullet (prompt requires 25+ words)
            if (b.split(/\s+/).length < 8) return false

            // signal 3: this bullet is fully contained in a longer bullet in the same role
            const norm = b.toLowerCase().replace(/[.,;!?]$/, '')
            const isSubFragment = arr.some((other) => {
              if (other === b) return false
              const otherNorm = other.toLowerCase().replace(/[.,;!?]$/, '')
              return otherNorm.length > norm.length && otherNorm.includes(norm)
            })
            return !isSubFragment
          })
        }

        // Trim to max bullet count for the role (based on title seniority).
        const normalizeCount = (bullets: string[], title?: string) => {
          const [, maxCount] = targetRangeFor(inferSeniority(title))
          return cleanBullets(bullets).slice(0, maxCount)
        }

        // deduplicate and normalize bullets for each company
        // use a globalSeen set to avoid repeating semantically identical bullets across companies
        const normalize = (s: string) => sanitizeText(s).toLowerCase()

        const globalSeen = new Set<string>()

        const workHistory = prev.workHistory.map((item) => {
          const next = parsed.workHistory?.find((entry: { id: string }) => entry.id === item.id)
          const incoming = Array.isArray(next?.bullets) && next.bullets.length > 0 ? next.bullets : item.bullets
          const localSeen = new Set<string>()
          const deduped: string[] = []

          for (const raw of incoming.map((b: string) => (b ?? '').trim()).filter(Boolean)) {
            const b = sanitizeText(raw)
            const key = normalize(b)

            if (localSeen.has(key) || globalSeen.has(key)) {
              // attempt a light role-based variation if possible (do not invent companies)
              if (item.title) {
                // only add role prefix if the bullet doesn't already appear role-prefixed
                if (!/^as a\s+/i.test(b)) {
                  const rolePrefix = `As a ${item.title}, `
                  const modified = rolePrefix + b.charAt(0).toLowerCase() + b.slice(1)
                  const modKey = normalize(modified)
                  if (!localSeen.has(modKey) && !globalSeen.has(modKey)) {
                    localSeen.add(modKey)
                    globalSeen.add(modKey)
                    deduped.push(modified)
                    continue
                  }
                }
              }
              // skip duplicate if no safe variation can be produced
              continue
            }

            localSeen.add(key)
            globalSeen.add(key)
            deduped.push(b)
          }

          const finalBullets = normalizeCount(deduped.length > 0 ? deduped : item.bullets, item.title)
          return {
            ...item,
            bullets: finalBullets,
          }
        })

        return {
          ...prev,
          summary: parsed.summary ? sanitizeText(parsed.summary) : prev.summary,
          skills: Array.isArray(flatSkills) && flatSkills.length > 0 ? flatSkills : prev.skills,
          skillDisplayLines: skillDisplayLines ?? prev.skillDisplayLines,
          skillGaps: suggestedTechnologySkills,
          coverLetter: parsed.coverLetter ? sanitizeText(parsed.coverLetter) : prev.coverLetter,
          workHistory,
        }
      })
      if (suggestedTechnologySkills.length > 0) {
        toast(
          `Resume generated with ${suggestedTechnologySkills.length} unsupported job requirement${
            suggestedTechnologySkills.length === 1 ? '' : 's'
          } listed in the skill gap report.`,
        )
      } else {
        toast.success('Resume generated with all extracted technologies accounted for.')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate content.'
      toast.error(message)
      updateDraft((prev) => buildMockResume(prev, profile))
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSave = async () => {
    if (isSaving) return
    if (isSaved && isSyncedWithLastSave) return
    if (!profile?.id) {
      const msg = 'Unable to save without a profile.'
      toast.error(msg)
      return
    }
    if (!companyName.trim()) {
      const msg = 'Please enter a company name before saving.'
      toast.error(msg)
      return
    }
    if (!jobTitle.trim()) {
      const msg = 'Please enter a job title before saving.'
      toast.error(msg)
      return
    }
    if (!notes.trim()) {
      const msg = 'Please add a job description before saving.'
      toast.error(msg)
      return
    }
    if (!hasResumeContent) {
      toast.error('Add some resume content (skills/bullets/summary) or click Generate before saving.')
      return
    }

    setIsSaving(true)
    const resolvedCompanyName = companyName.trim()
    const resolvedJobTitle = jobTitle.trim()
    const fileNames = buildFileNames(profile, resolvedCompanyName, resolvedJobTitle)
    const resumeSnapshot = buildResumeSnapshotForSave(draft)
    const savedFingerprint = buildAppliedJobSaveFingerprint({
      profileId: profile.id,
      companyName: resolvedCompanyName,
      jobTitle: resolvedJobTitle,
      jobDescription: notes.trim(),
      draft,
    })

    const { data: existingRow, error: existingError } = await supabase
      .from('applied_jobs')
      .select('id')
      .eq('profile_id', profile.id)
      .eq('company_name', resolvedCompanyName)
      .eq('job_title', resolvedJobTitle)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (existingError) {
      toast.error(existingError.message)
      setIsSaving(false)
      return
    }

    const patch = {
      folder_name: fileNames.folderName,
      status: 'applied' as const,
      company_name: resolvedCompanyName || null,
      job_title: resolvedJobTitle || null,
      job_description: notes.trim(),
      skills: draft.skills,
      resume_snapshot: resumeSnapshot,
    }

    const { error: writeError } = existingRow?.id
      ? await updateAppliedJob(supabase, existingRow.id, patch, {
          profileId: profile.id,
          isAdmin: false,
        })
      : await insertAppliedJob(supabase, {
          profile_id: profile.id,
          ...patch,
        })

    if (writeError) {
      toast.error(writeError.message)
      setIsSaving(false)
      return
    }

    // Applied job saved to DB; download uses folder_name subfolder and fixed filenames.
    lastSavedAppliedJobFingerprintRef.current = savedFingerprint
    setCompanySuggestions((prev) => {
      const trimmed = resolvedCompanyName.trim()
      if (!trimmed) return prev
      const key = trimmed.toLowerCase()
      const filtered = prev.filter((n) => n.toLowerCase() !== key)
      return [trimmed, ...filtered].slice(0, 40)
    })
    setTitleSuggestions((prev) => {
      const trimmed = resolvedJobTitle.trim()
      if (!trimmed) return prev
      const key = trimmed.toLowerCase()
      const filtered = prev.filter((t) => t.toLowerCase() !== key)
      return [trimmed, ...filtered].slice(0, 30)
    })
    setIsSaved(true)
    setIsSaving(false)
  }

  const handleSkillLinesDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const lines = draft.skillDisplayLines ?? []
    const oldIndex = skillSortIds.indexOf(String(active.id))
    const newIndex = skillSortIds.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    const nextLines = arrayMove(lines, oldIndex, newIndex)
    setSkillSortIds((prev) => arrayMove(prev, oldIndex, newIndex))
    updateDraft((prev) => ({
      ...prev,
      skillDisplayLines: nextLines,
      skills: flattenSkillsFromSkillDisplayLines(nextLines),
    }))
  }

  const handleBulletDragEnd =
    (companyId: string, workIndex: number) => (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return
      const ids = bulletSortIdsByCompany[companyId]
      if (!ids?.length) return
      const oldIndex = ids.indexOf(String(active.id))
      const newIndex = ids.indexOf(String(over.id))
      if (oldIndex < 0 || newIndex < 0) return
      updateDraft((prev) => {
        const next = [...prev.workHistory]
        const bullets = arrayMove([...next[workIndex].bullets], oldIndex, newIndex)
        next[workIndex] = { ...next[workIndex], bullets }
        return { ...prev, workHistory: next }
      })
      setBulletSortIdsByCompany((prev) => ({
        ...prev,
        [companyId]: arrayMove([...(prev[companyId] ?? [])], oldIndex, newIndex),
      }))
    }

  // Verify a FileSystemDirectoryHandle still has active read/write permission.
  // Handles loaded from IndexedDB on a new session often need re-grant.
  const verifyHandlePermission = async (handle: FileSystemDirectoryHandle): Promise<boolean> => {
    try {
      const h = handle as unknown as {
        queryPermission: (opts: { mode: string }) => Promise<string>
        requestPermission: (opts: { mode: string }) => Promise<string>
      }
      const status = await h.queryPermission({ mode: 'readwrite' })
      if (status === 'granted') return true
      const requested = await h.requestPermission({ mode: 'readwrite' })
      return requested === 'granted'
    } catch {
      return false
    }
  }

  // Fallback download for browsers that don't support the File System Access API
  // (Firefox, Safari, managed Chrome). Triggers the browser's native save dialog.
  const downloadFileBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleDownloadResume = async () => {
    // On browsers without File System Access API, skip the folder-handle check
    // and use blob downloads instead (handled later in the function).
    if (isFsApiSupported) {
      if (!downloadHandle) {
        toast.error('Pick a save folder first — click "Save as…" above.')
        return
      }
      const permitted = await verifyHandlePermission(downloadHandle)
      if (!permitted) {
        toast.error('Folder access expired — please pick the folder again with Save as…')
        return
      }
    }

    if (!hasResumeContent) {
      toast.error('Add resume content (skills/bullets/summary/cover letter) before downloading.')
      return
    }
    if (!isSaved) {
      toast.error('Save to the tracker first, then download (so files match what was stored).')
      return
    }
    if (
      lastSavedAppliedJobFingerprintRef.current == null ||
      currentAppliedJobFingerprint !== lastSavedAppliedJobFingerprintRef.current
    ) {
      toast.error('You changed something after the last save. Click Save again before downloading.')
      return
    }
    const { theme: resumeTheme, headerLayout: resumeHeaderLayoutId } = getActiveResumeStyle()
    const fullName = buildCandidateFullName(profile)
    const titleLine = profile?.role_title ?? ''
    const locationLine = profile?.location ?? ''
    const contactLine = [profile?.phone_number, profile?.email, profile?.linkedin_url]
      .filter((value): value is string => Boolean(value && value.trim()))
      .join(' | ')
    const displaySkills = getResumeTechnicalSkillDisplayLines(draft)
    const flatKeywords = getResumeSkillFlatKeywords(draft, displaySkills)

    // Expand keyword list to maximize highlighting in bullets:
    // - include flatKeywords (from skills and grouped items)
    // - also include component tokens from multi-word phrases (e.g., 'AWS Lambda' -> 'AWS', 'Lambda')
    // - deduplicate and sort by length desc so longer phrases match before shorter tokens
    const extraTokens = flatKeywords
      .map((k) => k.split(/[\s,/\-()]+/).map((t) => t.trim()).filter(Boolean))
      .flat()
    const keywordSet = new Set<string>([...flatKeywords.map((k) => k.trim()).filter(Boolean), ...extraTokens.map((k) => k.trim()).filter(Boolean)])
    const keywordList = Array.from(keywordSet).filter(Boolean).sort((a, b) => b.length - a.length)
    const experienceRightIndent = 360
    const rightTabStop = 10080 - experienceRightIndent
    const theme = resumeTheme.docx
    const fontFamily = theme.fontFamily
    const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const buildHighlightedRuns = (text: string, size = 21) => {
      if (!text) return [new TextRun({ text, size, color: theme.text, font: fontFamily })]
      if (keywordList.length === 0) {
        return [new TextRun({ text, size, color: theme.text, font: fontFamily })]
      }
      // match whole words only to avoid highlighting substrings (e.g., 'git' inside 'digital')
      const pattern = new RegExp(`\\b(${keywordList.map(escapeRegExp).join('|')})\\b`, 'gi')
      return text
        .split(pattern)
        .filter((chunk) => chunk.length > 0)
        .map((chunk) => {
          const isMatch = keywordList.some(
            (keyword) => keyword.toLowerCase() === chunk.toLowerCase(),
          )
          return new TextRun({ text: chunk, bold: isMatch, size, color: theme.text, font: fontFamily })
        })
    }
    // Build runs for a skill line of the form "Category: item1, item2"
    // Highlight (bold) the category label only; leave the items unhighlighted/plain.
    const buildHighlightedSkillRuns = (text: string, size = 21) => {
      if (!text) return [new TextRun({ text, size, color: theme.text, font: fontFamily })]
      const idx = text.indexOf(':')
      if (idx === -1) {
        // no category separator — render as plain highlighted runs (keywords elsewhere still bold)
        return buildHighlightedRuns(text, size)
      }
      const prefix = text.slice(0, idx + 1) + ' '
      const rest = text.slice(idx + 1).trim()
      // category label should be bold
      const prefixRun = new TextRun({ text: prefix, bold: true, size, color: theme.text, font: fontFamily })
      // items should be plain (no keyword highlighting here)
      const restRun = new TextRun({ text: rest, size, color: theme.text, font: fontFamily })
      return [prefixRun, restRun]
    }
    const experienceLine = (
      left: string,
      right: string,
      {
        boldLeft = false,
        leftColor = theme.text,
  leftSize = 21,
  rightSize = 19,
      }: {
        boldLeft?: boolean
        leftColor?: string
        leftSize?: number
        rightSize?: number
      } = {},
    ) =>
      new Paragraph({
        children: [
          new TextRun({ text: left, bold: boldLeft, size: leftSize, color: leftColor, font: fontFamily }),
          new TextRun({ text: '\t' }),
          new TextRun({ text: right, size: rightSize, color: theme.mutedText, font: fontFamily }),
        ],
        tabStops: [{ type: TabStopType.RIGHT, position: rightTabStop }],
        alignment: AlignmentType.LEFT,
        indent: { right: experienceRightIndent },
        spacing: { after: 40 },
      })
    const bulletLine = (text: string) =>
      new Paragraph({
        children: buildHighlightedRuns(text, 20),
        bullet: { level: 0 },
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 30 },
      })
    const sectionHeading = (text: string) =>
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: true,
            color: theme.headingText,
            size: 21,
            font: fontFamily,
          }),
        ],
        spacing: { before: 200, after: 80 },
        border: {
          bottom: {
            color: theme.divider,
            space: 1,
            value: BorderStyle.SINGLE,
            size: 12,
          },
        },
      })
    const educationMeta = (text: string) =>
      new Paragraph({
        children: [new TextRun({ text, size: 19, color: theme.mutedText, font: fontFamily })],
        spacing: { after: 60 },
      })

    const headerAlign =
      resumeHeaderLayoutId === 'left'
        ? AlignmentType.LEFT
        : resumeHeaderLayoutId === 'right'
          ? AlignmentType.RIGHT
          : resumeHeaderLayoutId === 'split'
            ? AlignmentType.LEFT
            : AlignmentType.CENTER

    const headerSpacer = new Paragraph({ text: '', spacing: { before: 16, after: 40 } })

    const splitHeader =
      resumeHeaderLayoutId === 'split'
        ? new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 62, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: fullName,
                            bold: true,
                            size: 38,
                            color: theme.text,
                            font: fontFamily,
                          }),
                        ],
                        alignment: AlignmentType.LEFT,
                        spacing: { after: 20 },
                      }),
                      ...(titleLine
                        ? [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: titleLine,
                                  bold: true,
                                  size: 23,
                                  color: theme.mutedText,
                                  font: fontFamily,
                                }),
                              ],
                              alignment: AlignmentType.LEFT,
                              spacing: { after: 8 },
                            }),
                          ]
                        : []),
                    ],
                  }),
                  new TableCell({
                    width: { size: 38, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    },
                    children: [
                      ...(locationLine
                        ? [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: locationLine,
                                  size: 20,
                                  color: theme.mutedText,
                                  font: fontFamily,
                                }),
                              ],
                              alignment: AlignmentType.RIGHT,
                              spacing: { after: contactLine ? 6 : 18 },
                            }),
                          ]
                        : []),
                      ...(contactLine
                        ? [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: contactLine,
                                  size: 20,
                                  color: theme.mutedText,
                                  font: fontFamily,
                                }),
                              ],
                              alignment: AlignmentType.RIGHT,
                              spacing: { after: 18 },
                            }),
                          ]
                        : []),
                    ],
                  }),
                ],
              }),
            ],
          })
        : null

    const headerChildrenBase =
      resumeHeaderLayoutId === 'split'
        ? [splitHeader, headerSpacer].filter(Boolean)
        : [
            new Paragraph({
              children: [
                new TextRun({
                  text: fullName,
                  bold: true,
                  size: 38,
                  color: theme.text,
                  font: fontFamily,
                }),
              ],
              alignment: headerAlign,
              spacing: { after: 40 },
            }),
            ...(titleLine
              ? [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: titleLine,
                        bold: true,
                        size: 23,
                        color: theme.mutedText,
                        font: fontFamily,
                      }),
                    ],
                    alignment: headerAlign,
                    spacing: { after: locationLine ? 20 : 40 },
                  }),
                ]
              : []),
            ...(locationLine
              ? [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: locationLine,
                        size: 20,
                        color: theme.mutedText,
                        font: fontFamily,
                      }),
                    ],
                    alignment: headerAlign,
                    spacing: { after: contactLine ? 10 : 50 },
                  }),
                ]
              : []),
            ...(contactLine
              ? [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: contactLine,
                        size: 20,
                        color: theme.mutedText,
                        font: fontFamily,
                      }),
                    ],
                    alignment: headerAlign,
                    spacing: { after: 60 },
                  }),
                ]
              : []),
          ]

    const headerChildren = headerChildrenBase

    const spacerAfterHeader =
      resumeHeaderLayoutId === 'split' ? [] : [new Paragraph({ text: '', spacing: { before: 16, after: 40 } })]

    const sectionChildren = [
      sectionHeading('SUMMARY'),
      new Paragraph({
        children: buildHighlightedRuns(draft.summary, 21),
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 140 },
      }),
      sectionHeading('TECHNICAL SKILLS'),
      ...displaySkills.map((line) =>
        new Paragraph({
          children: buildHighlightedSkillRuns(line, 20),
          bullet: { level: 0 },
          alignment: AlignmentType.LEFT,
          spacing: { after: 60 },
        }),
      ),
      new Paragraph({ text: '', spacing: { after: 80 } }),
      sectionHeading('EXPERIENCE'),
      ...draft.workHistory.flatMap((item) => [
        experienceLine(
          item.title || 'Role',
          `${monthToLabel(item.start)} - ${item.end === 'Present' ? 'Present' : monthToLabel(item.end)}`,
          { boldLeft: true, leftSize: 21, rightSize: 19 },
        ),
        experienceLine(
          item.company || 'Company',
          [item.location, workModeLabel(item.workMode)].filter(Boolean).join(' | '),
          { leftColor: theme.accent, leftSize: 21, rightSize: 19 },
        ),
        ...item.bullets.map((bullet) => bulletLine(bullet)),
        new Paragraph({ text: '' }),
      ]),
      sectionHeading('EDUCATION'),
      ...draft.education.map(
        (edu) =>
          new Paragraph({
            children: [
              new TextRun({
                text: `${edu.degree} ${edu.field ? `in ${edu.field}` : ''}`.trim(),
                bold: true,
                size: 21,
                color: theme.text,
                font: fontFamily,
              }),
            ],
            spacing: { after: 40 },
          }),
      ),
      ...draft.education.map((edu) =>
        educationMeta(
          [
            [edu.school, edu.location].filter(Boolean).join(' | '),
            `${monthToLabel(edu.start)} - ${edu.end === 'Present' ? 'Present' : monthToLabel(edu.end)}`,
          ]
            .filter(Boolean)
            .join(' | '),
        ),
      ),
    ]

    const doc = new Document({
      styles: {
        default: {
          document: {
            run: {
              font: fontFamily,
            },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 1080,
                bottom: 1080,
                left: 1080,
                right: 1080,
              },
            },
          },
          children: [
            ...headerChildren,
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              layout: TableLayoutType.FIXED,
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 100, type: WidthType.PERCENTAGE },
                      borders: {
                        top: { style: BorderStyle.SINGLE, size: 18, color: theme.text },
                        bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                        left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                        right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      },
                      margins: { top: 0, bottom: 0, left: 0, right: 0 },
                      children: [new Paragraph({ text: '' })],
                    }),
                  ],
                }),
              ],
            }),
            ...spacerAfterHeader,
            ...sectionChildren,
          ],
        },
      ],
    })

    const pdfWork = draft.workHistory.map((item) => ({
      title: item.title || 'Role',
      dateRange: `${monthToLabel(item.start)} - ${
        item.end === 'Present' ? 'Present' : monthToLabel(item.end)
      }`,
      company: item.company || 'Company',
      companyMeta: [item.location, workModeLabel(item.workMode)].filter(Boolean).join(' | '),
      bullets: item.bullets,
    }))
    const pdfEdu = draft.education.map((edu) => ({
      headline: `${edu.degree} ${edu.field ? `in ${edu.field}` : ''}`.trim(),
      meta: [
        [edu.school, edu.location].filter(Boolean).join(' | '),
        `${monthToLabel(edu.start)} - ${edu.end === 'Present' ? 'Present' : monthToLabel(edu.end)}`,
      ]
        .filter(Boolean)
        .join(' | '),
    }))
    const pdfBlob = buildResumePdfBlob({
      fullName,
      titleLine,
      locationLine,
      contactLine,
      summary: draft.summary,
      displaySkills,
      workHistory: pdfWork,
      education: pdfEdu,
      theme: resumeTheme.pdf,
      headerLayout: resumeHeaderLayoutId,
    })

    const blob = await Packer.toBlob(doc)
    const fullNameSlug = sanitizeFilePart(buildCandidateFullName(profile), 'candidate')
    const roleSlug = sanitizeFilePart(jobTitle || profile?.role_title || '', 'role')
    const companySlug = sanitizeFilePart(companyName || '', 'company')
    const folderName = `${fullNameSlug}_${roleSlug}_${companySlug}`
    const coverText = (draft.coverLetter ?? '').trim()
    const coverTextNormalized = coverText.length > 0 ? coverText.replace(/\r?\n/g, '\r\n') + '\r\n' : ''

    // Browsers without File System Access API (Firefox, Safari, etc.):
    // fall back to standard blob downloads — each file triggers the browser's
    // native save dialog and lands in the user's Downloads folder.
    if (!isFsApiSupported || !downloadHandle) {
      downloadFileBlob(blob, `${folderName}_resume.docx`)
      // Resolve jsPDF blob to a standard Blob via ArrayBuffer for cross-browser compatibility
      downloadFileBlob(new Blob([await pdfBlob.arrayBuffer()], { type: 'application/pdf' }), `${folderName}_resume.pdf`)
      if (coverTextNormalized) {
        downloadFileBlob(new Blob([coverTextNormalized], { type: 'text/plain' }), `${folderName}_coverletter.txt`)
      }
      toast.success('Resume downloaded — check your Downloads folder.')
      return
    }

    try {
      const folderHandle = await downloadHandle.getDirectoryHandle(folderName, { create: true })
      const resumeHandle = await folderHandle.getFileHandle('resume.docx', { create: true })
      const resumeWritable = await resumeHandle.createWritable()
      await resumeWritable.write(blob)
      await resumeWritable.close()

      const pdfHandle = await folderHandle.getFileHandle('resume.pdf', { create: true })
      const pdfWritable = await pdfHandle.createWritable()
      // jsPDF's output('blob') is not fully compatible with FileSystemWritableFileStream.
      // Converting to ArrayBuffer first ensures the write commits cleanly (no leftover .crswap).
      await pdfWritable.write(await pdfBlob.arrayBuffer())
      await pdfWritable.close()

      const coverHandle = await folderHandle.getFileHandle('coverletter.txt', { create: true })
      const coverWritable = await coverHandle.createWritable()
      await coverWritable.write(coverTextNormalized)
      await coverWritable.close()

      toast.success(`Saved to folder: ${folderName}`)
    } catch (fsErr) {
      if (import.meta.env.DEV) {
        console.warn('[ResumeBuilder] File System API write failed:', fsErr)
      }
      // Do NOT clear the handle — keep the selected folder so the user can retry without re-picking.
      toast.error('Could not save to that folder. Please try again or pick a different folder with Save as…')
    }
  }

  // cover-letter-specific handler removed: downloads now bundled with `handleDownloadResume`

  return (
    <div className="ui-page-admin">
      <div className="ui-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/35 to-cyan-500/15 text-indigo-100 ring-1 ring-app-accent/35">
              <FiFileText className="text-base" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Resume tools</p>
              <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-app-fg">Resume & Cover Letter</h1>
            </div>
          </div>
          <Link
            to="/resume-style"
            className="inline-flex shrink-0 items-center justify-center self-start rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] font-semibold text-indigo-200 transition hover:border-indigo-400 hover:text-white sm:mt-0.5"
          >
            Open resume style preview
          </Link>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-app-fg-muted">
          Downloads resume and cover letter to a local folder.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="ui-card lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">Job description</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 rounded-full bg-indigo-500/80 px-4 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <LoadingSpinner label="Generating" />
                    {generatingTokens > 0 ? `Generating… (${generatingTokens.toLocaleString()} tokens)` : 'Generating…'}
                  </>
                ) : (
                  <>
                    <FiZap /> Generate
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isSaving || isGenerating}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-indigo-200"
              >
                <FiRefreshCw /> Reset
              </button>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="text-xs font-medium text-slate-300">
              Company <span className="text-red-400">*</span>
              <div className="relative mt-2">
                <input
                  value={companyName}
                  onChange={(event) => {
                    setCompanyName(event.target.value)
                    setCompanySuggestOpen(true)
                    markUnsaved()
                  }}
                  onFocus={() => setCompanySuggestOpen(true)}
                  onBlur={scheduleCloseCompanySuggest}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      setCompanySuggestOpen(false)
                      return
                    }
                    if (!companySuggestOpen) return
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setCompanySuggestActiveIndex((prev) => {
                        const max = filteredCompanySuggestions.length - 1
                        if (max < 0) return -1
                        return Math.min(max, prev < 0 ? 0 : prev + 1)
                      })
                      return
                    }
                    if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      setCompanySuggestActiveIndex((prev) => {
                        const max = filteredCompanySuggestions.length - 1
                        if (max < 0) return -1
                        return Math.max(0, prev < 0 ? 0 : prev - 1)
                      })
                      return
                    }
                    if (event.key === 'Enter') {
                      const idx = companySuggestActiveIndex
                      if (idx >= 0 && idx < filteredCompanySuggestions.length) {
                        event.preventDefault()
                        applyCompanySuggestion(filteredCompanySuggestions[idx])
                      }
                    }
                  }}
                  placeholder="Company name"
                  className="w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                {companySuggestOpen && filteredCompanySuggestions.length > 0 && (
                  <div
                    onMouseDown={clearCompanySuggestCloseTimer}
                    className="absolute left-0 right-0 z-20 mt-2 origin-top overflow-hidden rounded-2xl border border-white/10 bg-slate-950/95 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.9)] backdrop-blur transition"
                  >
                    <ul className="max-h-56 overflow-auto app-scrollbar">
                      {filteredCompanySuggestions.map((name, idx) => {
                        const q = companyName.trim()
                        const qLower = q.toLowerCase()
                        const nameLower = name.toLowerCase()
                        const matchIndex = q ? nameLower.indexOf(qLower) : -1
                        const before = matchIndex >= 0 ? name.slice(0, matchIndex) : name
                        const match = matchIndex >= 0 ? name.slice(matchIndex, matchIndex + q.length) : ''
                        const after = matchIndex >= 0 ? name.slice(matchIndex + q.length) : ''
                        const isActive = idx === companySuggestActiveIndex
                        return (
                        <li key={name}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              applyCompanySuggestion(name)
                            }}
                            className={`w-full px-4 py-2 text-left text-[13px] text-slate-200 hover:bg-indigo-500/15 hover:text-white ${
                              isActive ? 'bg-indigo-500/15 text-white' : ''
                            }`}
                          >
                            {matchIndex >= 0 ? (
                              <>
                                {before}
                                <span className="font-semibold text-indigo-200">{match}</span>
                                {after}
                              </>
                            ) : (
                              name
                            )}
                          </button>
                        </li>
                      )})}
                    </ul>
                  </div>
                )}
              </div>
            </label>
            <label className="text-xs font-medium text-slate-300">
              Job title <span className="text-red-400">*</span>
              <div className="relative mt-2">
                <input
                  value={jobTitle}
                  onChange={(event) => {
                    setJobTitle(event.target.value)
                    setTitleSuggestOpen(true)
                    markUnsaved()
                  }}
                  onFocus={() => setTitleSuggestOpen(true)}
                  onBlur={scheduleCloseTitleSuggest}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      setTitleSuggestOpen(false)
                      return
                    }
                    if (!titleSuggestOpen) return
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setTitleSuggestActiveIndex((prev) => {
                        const max = filteredTitleSuggestions.length - 1
                        if (max < 0) return -1
                        return Math.min(max, prev < 0 ? 0 : prev + 1)
                      })
                      return
                    }
                    if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      setTitleSuggestActiveIndex((prev) => {
                        const max = filteredTitleSuggestions.length - 1
                        if (max < 0) return -1
                        return Math.max(0, prev < 0 ? 0 : prev - 1)
                      })
                      return
                    }
                    if (event.key === 'Enter') {
                      const idx = titleSuggestActiveIndex
                      if (idx >= 0 && idx < filteredTitleSuggestions.length) {
                        event.preventDefault()
                        applyTitleSuggestion(filteredTitleSuggestions[idx])
                      }
                    }
                  }}
                  placeholder={companyName.trim() ? 'e.g. Senior Engineer' : 'Pick a company to see past titles'}
                  className="w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                {titleSuggestOpen && filteredTitleSuggestions.length > 0 && (
                  <div
                    onMouseDown={clearTitleSuggestCloseTimer}
                    className="absolute left-0 right-0 z-20 mt-2 origin-top overflow-hidden rounded-2xl border border-white/10 bg-slate-950/95 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.9)] backdrop-blur transition"
                  >
                    <ul className="max-h-56 overflow-auto app-scrollbar">
                      {filteredTitleSuggestions.map((title, idx) => {
                        const q = jobTitle.trim()
                        const qLower = q.toLowerCase()
                        const titleLower = title.toLowerCase()
                        const matchIndex = q ? titleLower.indexOf(qLower) : -1
                        const before = matchIndex >= 0 ? title.slice(0, matchIndex) : title
                        const match = matchIndex >= 0 ? title.slice(matchIndex, matchIndex + q.length) : ''
                        const after = matchIndex >= 0 ? title.slice(matchIndex + q.length) : ''
                        const isActive = idx === titleSuggestActiveIndex
                        return (
                          <li key={`${title}-${idx}`}>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => applyTitleSuggestion(title)}
                              className={`w-full px-4 py-2 text-left text-[13px] text-slate-200 hover:bg-indigo-500/15 hover:text-white ${
                                isActive ? 'bg-indigo-500/15 text-white' : ''
                              }`}
                            >
                              {matchIndex >= 0 ? (
                                <>
                                  {before}
                                  <span className="font-semibold text-indigo-200">{match}</span>
                                  {after}
                                </>
                              ) : (
                                title
                              )}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </label>
            <div className="md:col-span-2">
              <p className="text-xs font-medium text-slate-300">Resume style</p>
              <p className="mt-1 text-xs text-slate-500">
                Use <strong className="font-medium text-slate-400">Open resume style preview</strong> at the top of
                this page; choices are saved for downloads.
              </p>
            </div>
            <label className="text-xs font-medium text-slate-300 md:col-span-2">
              Resume prompt focus
              <CustomSelect
                className="mt-2"
                value={resumeJobType}
                onChange={(next) => {
                  setResumeJobType(isResumeJobTypeId(next) ? next : 'default')
                  markUnsaved()
                }}
                options={RESUME_JOB_TYPE_OPTIONS.map((opt) => ({
                  value: opt.id,
                  label: opt.label,
                }))}
              />
            </label>
          </div>
          <label className="mt-3 block text-xs font-medium text-slate-300">
            Custom instructions (optional)
            <textarea
              value={customPromptInstructions}
              onChange={(event) => {
                setCustomPromptInstructions(event.target.value)
                markUnsaved()
              }}
              disabled={!isCustomPromptEnabled}
              rows={4}
              placeholder="Short rules only, e.g. UK spelling, max bullet length, tone."
              className="mt-2 w-full resize-y rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 hide-scrollbar"
            />
            <span className="mt-1 block font-normal text-slate-500">Only when prompt focus is “Custom prompt”.</span>
          </label>
          <label className="mt-4 block text-xs font-medium text-slate-300">
            Job description <span className="text-red-400">*</span>
            <textarea
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value)
                markUnsaved()
              }}
              rows={8}
              aria-required="true"
              placeholder="Paste the full job posting here."
              className="mt-2 w-full resize-y overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none hide-scrollbar"
            />
            <span className="mt-1 block font-normal text-slate-500">
              At least 100 characters to run Generate. Required to Save your application to the tracker.
            </span>
          </label>
          {isFsApiSupported ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={chooseDownloadFolder}
                title="Pick where DOCX, PDF, and cover letter are saved"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:border-indigo-400 hover:text-white"
              >
                Save as…
              </button>
              {downloadHandleName ? (
                <div className="flex min-w-0 max-w-full flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
                  <span className="truncate text-xs font-medium text-slate-100" title={downloadHandleName}>
                    {downloadHandleName}
                  </span>
                  <button
                    type="button"
                    onClick={clearSavedDownloadFolder}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 px-2 py-1 text-xs font-semibold text-rose-300 transition hover:border-rose-400 hover:text-white"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-400">No folder selected — pick a local folder (not OneDrive or Google Drive)</span>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-400">Downloads go to your browser's Downloads folder.</p>
          )}
        </section>

        {draft.skillGaps && draft.skillGaps.length > 0 && (
          <section className="ui-card border-amber-400/30 lg:col-span-2">
            <h2 className="text-base font-semibold text-amber-100">Job requirement gaps</h2>
            <p className="mt-1 text-xs text-amber-200/70">
              These technologies appear in the job description but are not evidenced by your profile. They are not
              included in the exported resume.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {draft.skillGaps.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full border border-amber-300/25 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-100"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="ui-card lg:col-span-2">
          <h2 className="text-base font-semibold text-white">Summary</h2>
          <textarea
            value={draft.summary}
            onChange={(event) =>
              updateDraft((prev) => ({ ...prev, summary: event.target.value }))
            }
            placeholder="One tight paragraph: who you are, what you do, strongest proof."
            rows={4}
            className="mt-3 w-full resize-none overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none hide-scrollbar"
          />
        </section>

        <section className="ui-card lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Technical skills</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {usesGroupedSkillLines
              ? 'Grouped lines match your exported resume. Edit below; regenerate replaces them.'
              : 'Add skill lines exactly as they should appear on the resume (drag the grip to reorder).'}
          </p>

          {showResumeSkillsReadOnly && (
            <div className="mt-4 rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                On your resume (grouped)
              </p>
              <ul className="mt-3 list-none space-y-2.5 pl-0">
                {resumeSkillLines.map((line, idx) => (
                  <li key={`preview-${idx}`} className="flex gap-2.5 text-sm">
                    <span className="select-none text-indigo-300/90" aria-hidden>
                      •
                    </span>
                    <SkillResumeLineReadOnly line={line} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Same layout as DOCX / PDF — drag the grip handle to reorder
            </p>
            {skillSortIds.length === skillEditorLines.length ? (
              <DndContext
                sensors={skillDnDSensors}
                collisionDetection={closestCenter}
                onDragEnd={handleSkillLinesDragEnd}
              >
                <SortableContext items={skillSortIds} strategy={verticalListSortingStrategy}>
                  <ul className="space-y-2">
                    {skillEditorLines.map((line, index) => (
                      <SortableSkillLineRow
                        key={skillSortIds[index]}
                        id={skillSortIds[index]}
                        line={line}
                        index={index}
                        onLineChange={(i, value) => {
                          const base = [...skillEditorLines]
                          base[i] = value
                          const flat = flattenSkillsFromSkillDisplayLines(base)
                          updateDraft((prev) => ({ ...prev, skillDisplayLines: base, skills: flat }))
                        }}
                        onRemove={(i) => {
                          setSkillSortIds((prev) => prev.filter((_, j) => j !== i))
                          const next = skillEditorLines.filter((_, j) => j !== i)
                          const flat = flattenSkillsFromSkillDisplayLines(next)
                          updateDraft((prev) => ({
                            ...prev,
                            skillDisplayLines: next.length > 0 ? next : undefined,
                            skills: flat,
                          }))
                        }}
                      />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
            ) : (
              <p className="text-xs text-slate-500">Syncing skill rows…</p>
            )}

            <button
              type="button"
              onClick={() => {
                setSkillSortIds((prev) => [...prev, newId()])
                const nextLines = [...skillEditorLines, '']
                updateDraft((prev) => ({
                  ...prev,
                  skillDisplayLines: nextLines,
                  skills: flattenSkillsFromSkillDisplayLines(nextLines),
                }))
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-200 transition hover:text-white"
            >
              <FiPlus /> Add skill line
            </button>
          </div>
        </section>

        <section className="ui-card lg:col-span-2">
          <h2 className="text-base font-semibold text-white">Work history</h2>
          <div className="mt-4 space-y-4">
            {draft.workHistory.map((item, index) => (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.title || 'Role'} · {item.company || 'Company'}
                    </p>
                    <p className="text-xs text-slate-400">
                      {monthToLabel(item.start)} - {item.end === 'Present' ? 'Present' : monthToLabel(item.end)}
                    </p>
                  </div>
                  {(item.location || item.workMode) && (
                    <div className="text-xs text-slate-400">
                      {[item.location, workModeLabel(item.workMode)].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                <div className="mt-3 space-y-2">
                  <p className="text-[11px] text-slate-500">Drag the grip handle to reorder bullets.</p>
                  {bulletSortIdsByCompany[item.id]?.length === item.bullets.length ? (
                    <DndContext
                      sensors={bulletDnDSensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleBulletDragEnd(item.id, index)}
                    >
                      <SortableContext
                        items={bulletSortIdsByCompany[item.id] ?? []}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-2">
                          {item.bullets.map((bullet, bulletIndex) => {
                            const bulletIds = bulletSortIdsByCompany[item.id]
                            const sortableId = bulletIds?.[bulletIndex]
                            if (!sortableId) return null
                            return (
                            <SortableBulletRow
                              key={sortableId}
                              id={sortableId}
                              bullet={bullet}
                              bulletIndex={bulletIndex}
                              companyIndex={index}
                              onBulletChange={(companyIdx, bIdx, value) =>
                                updateDraft((prev) => {
                                  const next = [...prev.workHistory]
                                  const bullets = [...next[companyIdx].bullets]
                                  bullets[bIdx] = value
                                  next[companyIdx] = { ...next[companyIdx], bullets }
                                  return { ...prev, workHistory: next }
                                })
                              }
                              onRemove={(companyIdx, bIdx) =>
                                updateDraft((prev) => {
                                  const next = [...prev.workHistory]
                                  next[companyIdx] = {
                                    ...next[companyIdx],
                                    bullets: next[companyIdx].bullets.filter((_, idx) => idx !== bIdx),
                                  }
                                  return { ...prev, workHistory: next }
                                })
                              }
                            />
                            )
                          })}
                        </div>
                      </SortableContext>
                    </DndContext>
                  ) : (
                    <p className="text-xs text-slate-500">Syncing bullets…</p>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((prev) => {
                        const next = [...prev.workHistory]
                        next[index] = { ...next[index], bullets: [...next[index].bullets, ''] }
                        return { ...prev, workHistory: next }
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-200 transition hover:text-white"
                  >
                    <FiPlus /> Add bullet
                  </button>
                </div>
              </div>
            ))}
            {draft.workHistory.length === 0 && (
              <p className="text-xs text-slate-400">Add company history to build bullets.</p>
            )}
          </div>
        </section>

        <section className="ui-card lg:col-span-2">
          <h2 className="text-base font-semibold text-white">Education</h2>
          <div className="mt-4 space-y-3">
            {draft.education.map((item) => (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
                <p className="text-sm font-semibold text-white">
                  {item.degree} {item.field ? `in ${item.field}` : ''}
                </p>
                <p className="text-xs text-slate-400">
                  {[item.school, item.location].filter(Boolean).join(' · ')} · {monthToLabel(item.start)} - {item.end === 'Present' ? 'Present' : monthToLabel(item.end)}
                </p>
              </div>
            ))}
            {draft.education.length === 0 && (
              <p className="text-xs text-slate-400">No education entries yet.</p>
            )}
          </div>
        </section>

        <section className="ui-card lg:col-span-2">
          <h2 className="text-base font-semibold text-white">Cover letter</h2>
          <textarea
            value={draft.coverLetter}
            onChange={(event) =>
              updateDraft((prev) => ({ ...prev, coverLetter: event.target.value }))
            }
            rows={6}
            placeholder="Short letter: interest in the role, 1–2 wins, close with thanks."
            className="mt-3 w-full resize-none overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none hide-scrollbar"
          />
        </section>

        <section className="flex flex-wrap items-center gap-3 lg:col-span-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || (isSaved && isSyncedWithLastSave)}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-500/80 px-5 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <LoadingSpinner label="Saving application" />
                Saving...
              </>
            ) : isSaved && isSyncedWithLastSave ? (
              <>
                <FiSave /> Saved
              </>
            ) : (
              <>
                <FiSave /> Save
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadResume}
            className={`inline-flex items-center gap-2 rounded-full border border-white/10 px-5 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-indigo-200 ${
              canDownloadResume ? '' : 'cursor-not-allowed opacity-40'
            }`}
          >
            <FiDownload /> Download
          </button>
          {/* cover letter download removed - unified into single Download button */}
        </section>
      </div>
    </div>
  )
}
