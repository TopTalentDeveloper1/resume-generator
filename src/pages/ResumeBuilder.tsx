import { useEffect, useMemo, useState } from 'react'
import {
  FiChevronDown,
  FiChevronUp,
  FiDownload,
  FiFileText,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiZap,
  FiTrash2,
} from 'react-icons/fi'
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
import { useAuth } from '../hooks/useAuth'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import { supabase } from '../lib/supabaseClient'
import { insertAppliedJob } from '../lib/supabase/repositories'
import { buildResumePdfBlob } from '../lib/resumePdf'
import { DEFAULT_RESUME_STYLE_ID, getResumeTheme, RESUME_THEMES, type ResumeStyleId } from '../lib/resumeStyles'
import {
  DEFAULT_RESUME_HEADER_LAYOUT_ID,
  getResumeHeaderLayout,
  RESUME_HEADER_LAYOUTS,
  type ResumeHeaderLayoutId,
} from '../lib/resumeLayouts'
import {
  buildResumeUserMessage,
  isResumeJobTypeId,
  RESUME_JOB_TYPE_OPTIONS,
  RESUME_SYSTEM_PROMPT,
  type ResumeJobTypeId,
} from '../lib/resumeGenerationPrompts'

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
  workHistory: WorkHistoryItem[]
  education: EducationItem[]
  coverLetter: string
}

type SavedFiles = {
  resume: string
  coverLetter: string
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
      bullets: [''],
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
    resume: `${baseName}_resume.docx`,
    coverLetter: `${baseName}_cover-letter.txt`,
  }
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
  const [isSaving, setIsSaving] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [hasGenerated, setHasGenerated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [skillInput, setSkillInput] = useState('')
  const [downloadHandle, setDownloadHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [downloadHandleName, setDownloadHandleName] = useState<string | null>(null)
  const [resumeJobType, setResumeJobType] = useState<ResumeJobTypeId>('default')
  const [customPromptInstructions, setCustomPromptInstructions] = useState('')
  const isCustomPromptEnabled = resumeJobType === 'custom'
  const [resumeStyleId, setResumeStyleId] = useState<ResumeStyleId>(DEFAULT_RESUME_STYLE_ID)
  const resumeTheme = useMemo(() => getResumeTheme(resumeStyleId), [resumeStyleId])
  const [resumeHeaderLayoutId, setResumeHeaderLayoutId] = useState<ResumeHeaderLayoutId>(
    DEFAULT_RESUME_HEADER_LAYOUT_ID,
  )

  // persist per-user resume style in localStorage
  useEffect(() => {
    const profileId = profile?.id
    if (!profileId) return
    const key = `resumeStyle:${profileId}`
    try {
      const stored = localStorage.getItem(key)
      if (stored && stored in RESUME_THEMES) {
        setResumeStyleId(stored as ResumeStyleId)
      } else {
        setResumeStyleId(DEFAULT_RESUME_STYLE_ID)
      }
    } catch {
      // ignore
    }
  }, [profile?.id])

  useEffect(() => {
    const profileId = profile?.id
    if (!profileId) return
    const key = `resumeStyle:${profileId}`
    try {
      localStorage.setItem(key, resumeStyleId)
    } catch {
      // ignore
    }
  }, [profile?.id, resumeStyleId])

  // persist per-user resume header layout in localStorage
  useEffect(() => {
    const profileId = profile?.id
    if (!profileId) return
    const key = `resumeHeaderLayout:${profileId}`
    try {
      const stored = localStorage.getItem(key)
      setResumeHeaderLayoutId(getResumeHeaderLayout(stored))
    } catch {
      // ignore
    }
  }, [profile?.id])

  useEffect(() => {
    const profileId = profile?.id
    if (!profileId) return
    const key = `resumeHeaderLayout:${profileId}`
    try {
      localStorage.setItem(key, resumeHeaderLayoutId)
    } catch {
      // ignore
    }
  }, [profile?.id, resumeHeaderLayoutId])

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
        toast.success(name ? `Download folder set: ${name}` : 'Download folder saved')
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
    toast.success('Saved download folder cleared')
  }

  const markUnsaved = () => {
    setIsSaved(false)
    setHasGenerated(false)
  }

  const updateDraft = (updater: (prev: ResumeDraft) => ResumeDraft) => {
    setDraft((prev) => updater(prev))
    setIsSaved(false)
    setIsDraftDirty(true)
    setHasGenerated(false)
  }

  const handleReset = () => {
    setDraft(baseDraft)
    setNotes('')
    setCompanyName('')
    setJobTitle('')
    setResumeJobType('default')
    setCustomPromptInstructions('')
    setError(null)
    setIsSaved(false)
    setIsDraftDirty(false)
    setHasGenerated(false)
  }

  useEffect(() => {
    if (!isDraftDirty) {
      setDraft(baseDraft)
    }
  }, [baseDraft, isDraftDirty])

  const handleGenerate = async () => {
    if (!companies || companies.length === 0) {
      const msg = 'Please add at least one company before generating.'
      setError(msg)
      toast.error(msg)
      return
    }

    if (!educations || educations.length === 0) {
      const msg = 'Please add at least one education entry before generating.'
      setError(msg)
      toast.error(msg)
      return
    }

    if (!companyName.trim()) {
      const msg = 'Please enter a company name before generating.'
      setError(msg)
      toast.error(msg)
      return
    }

    if (!jobTitle.trim()) {
      const msg = 'Please enter a job title before generating.'
      setError(msg)
      toast.error(msg)
      return
    }

    const jdLength = notes.trim().length
    if (jdLength < 100) {
      const msg = 'Job description must be at least 100 characters.'
      setError(msg)
      toast.error(msg)
      return
    }

    setIsGenerating(true)
    setError(null)

    const apiKey = import.meta.env.VITE_OPENAI_API_KEY as string | undefined
    if (!apiKey) {
      const msg = 'Missing OpenAI API key. Please add it to your environment variables.'
      setError(msg)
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
      workHistory: draft.workHistory.map((item) => ({
        id: item.id,
        company: item.company,
        title: item.title,
        start: item.start,
        end: item.end,
        location: item.location,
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
          temperature: 0.4,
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

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        const message = data?.error?.message ?? `OpenAI request failed (${response.status}).`
        throw new Error(message)
      }

      const content = data?.choices?.[0]?.message?.content ?? '{}'
      const sanitizedContent = content
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim()
      const parsed = JSON.parse(sanitizedContent)

      // helper to build display lines from categorized objects
      // merges claimed and suggested categories into lines like:
      // Category: claimed1, claimed2; suggested: suggested1, suggested2
      const buildDisplayLinesFromCategories = (
        claimed: Record<string, string[]> = {},
        suggested: Record<string, string[]> = {},
      ) =>
        Object.keys({ ...claimed, ...suggested })
          .filter((k) => ((claimed[k] ?? []).length > 0) || ((suggested[k] ?? []).length > 0))
          .map((k) => {
            const claimedItems = (claimed[k] ?? []).map((s) => (s ?? '').trim()).filter(Boolean)
            const suggestedItems = (suggested[k] ?? []).map((s) => (s ?? '').trim()).filter(Boolean)
            // merge claimed and suggested items, claimed first, deduplicated preserving order
            const seen = new Set<string>()
            const merged: string[] = []
            for (const it of [...claimedItems, ...suggestedItems]) {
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
          const suggestedCat = parsed.suggestedSkillsByCategory && typeof parsed.suggestedSkillsByCategory === 'object'
            ? (parsed.suggestedSkillsByCategory as Record<string, string[]>)
            : {}
          flatSkills = Array.from(new Set((Object.values(cat) ?? []).flat().map((s) => (s ?? '').trim()).filter(Boolean)))
          skillDisplayLines = buildDisplayLinesFromCategories(cat, suggestedCat)
        } else if (Array.isArray(parsed.claimedSkills)) {
          // fallback: model returned flat claimedSkills
          flatSkills = parsed.claimedSkills.map((s: string) => (s ?? '').trim()).filter(Boolean)
        } else if (Array.isArray(parsed.skills)) {
          // legacy fallback
          flatSkills = parsed.skills.map((s: string) => (s ?? '').trim()).filter(Boolean)
        }

        // if we didn't get categorized claimed skills but have suggested categories, show them
        if (!skillDisplayLines && parsed.suggestedSkillsByCategory && typeof parsed.suggestedSkillsByCategory === 'object') {
          const suggestedOnly = parsed.suggestedSkillsByCategory as Record<string, string[]>
          skillDisplayLines = buildDisplayLinesFromCategories({}, suggestedOnly)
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

        // helper: desired bullet count range by seniority
        const targetRangeFor = (seniority: string) => {
          switch (seniority) {
            case 'junior':
              return [3, 5]
            case 'senior':
              return [5, 7]
            default:
              return [4, 6]
          }
        }

        // helper: split a long bullet into sentence-like parts to create more bullets
        const splitIntoFragments = (text: string) =>
          (text ?? '')
            .split(/(?<=[.!?;])\s+/)
            .map((s) => s.replace(/[\s\n]+/g, ' ').trim())
            .filter(Boolean)

        // helper: expand or trim bullets to match desired counts without inventing new claims
        const normalizeCount = (bullets: string[], title?: string) => {
          const seniority = inferSeniority(title)
          const [minCount, maxCount] = targetRangeFor(seniority)

          // sanitize bullets
          const sanitized = bullets.map((b) => sanitizeText(b)).filter(Boolean)

          // if already within range, return as-is (or trim to max)
          if (sanitized.length >= minCount && sanitized.length <= maxCount) return sanitized.slice(0, maxCount)

          // if too many, trim to max
          if (sanitized.length > maxCount) return sanitized.slice(0, maxCount)

          // if too few, try to split long bullets into sentence fragments
          const expanded: string[] = []
          for (const b of sanitized) {
            const parts = splitIntoFragments(b)
            if (parts.length > 1) {
              for (const p of parts) {
                if (expanded.length < maxCount) expanded.push(p)
              }
            } else {
              expanded.push(b)
            }
            if (expanded.length >= minCount) break
          }

          // if still short, try secondary split on ' and ' (conservative)
          if (expanded.length < minCount) {
            for (const b of sanitized) {
              const parts = b.split(/\s+and\s+/i).map((s) => s.trim()).filter(Boolean)
              if (parts.length > 1) {
                for (const p of parts) {
                  if (!expanded.includes(p) && expanded.length < maxCount) expanded.push(p)
                }
              }
              if (expanded.length >= minCount) break
            }
          }

          // final fallback: repeat existing bullets with conservative, non-fabricated prefix to reach minCount
          let idx = 0
          while (expanded.length < minCount && sanitized.length > 0) {
            const candidate = sanitized[idx % sanitized.length]
            const variation = candidate.startsWith('Contributed') || candidate.startsWith('Supported') ? candidate : `Contributed to ${candidate.charAt(0).toLowerCase()}${candidate.slice(1)}`
            if (!expanded.includes(variation)) expanded.push(variation)
            idx += 1
            if (idx > sanitized.length * 3) break
          }

          return expanded.slice(0, maxCount)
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
            skillDisplayLines,
            coverLetter: parsed.coverLetter ? sanitizeText(parsed.coverLetter) : prev.coverLetter,
          workHistory,
        }
      })
      setHasGenerated(true)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate content.'
      setError(message)
      toast.error(message)
      updateDraft((prev) => buildMockResume(prev, profile))
      setHasGenerated(true)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSave = async () => {
    if (isSaved || isSaving) return
    if (!hasGenerated) {
      const msg = 'Please generate a resume before saving.'
      setError(msg)
      toast.error(msg)
      return
    }
    if (!profile?.id) {
      const msg = 'Unable to save without a profile.'
      setError(msg)
      toast.error(msg)
      return
    }
    if (!companyName.trim()) {
      const msg = 'Please enter a company name before saving.'
      setError(msg)
      toast.error(msg)
      return
    }
    if (!jobTitle.trim()) {
      const msg = 'Please enter a job title before saving.'
      setError(msg)
      toast.error(msg)
      return
    }
    if (!notes.trim()) {
      const msg = 'Please add a job description before saving.'
      setError(msg)
      toast.error(msg)
      return
    }

    setIsSaving(true)
    setError(null)
    const resolvedCompanyName = companyName.trim()
    const resolvedJobTitle = jobTitle.trim()
    const fileNames = buildFileNames(profile, resolvedCompanyName, resolvedJobTitle)
    const { error: insertError } = await insertAppliedJob(supabase, {
      profile_id: profile.id,
      company_name: resolvedCompanyName || null,
      job_title: resolvedJobTitle || null,
      job_description: notes.trim(),
      resume_name: fileNames.resume,
      cover_letter_name: fileNames.coverLetter,
      skills: draft.skills,
    })

    if (insertError) {
      setError(insertError.message)
      toast.error(insertError.message)
      setIsSaving(false)
      return
    }

    // filenames persisted to DB via resume_name / cover_letter_name; no local savedFiles state
    setIsSaved(true)
    setIsSaving(false)
  }

  const moveItem = (items: string[], from: number, to: number) => {
    if (to < 0 || to >= items.length) return items
    const next = [...items]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    return next
  }

  const handleDownloadResume = async () => {
    // Require user to choose a download folder explicitly
    if (!downloadHandle) {
      toast.error('Please choose the folder which saves resume and cover letter')
      return
    }
    const fullName = buildCandidateFullName(profile)
    const titleLine = profile?.role_title ?? ''
    const locationLine = profile?.location ?? ''
    const contactLine = [profile?.phone_number, profile?.email, profile?.linkedin_url]
      .filter((value): value is string => Boolean(value && value.trim()))
      .join(' | ')
    // Prepare skills for display in DOCX.
    // If skills are provided in "Category: item" form, group them by category
    // and render as "Category: item1, item2". Keep uncategorized skills as-is.
    let displaySkills: string[]
    let flatKeywords: string[]
    if (Array.isArray(draft.skillDisplayLines) && draft.skillDisplayLines.length > 0) {
      // model returned categorized display lines
      displaySkills = draft.skillDisplayLines
      // build flat keywords from those lines (category: item1, item2 -> items)
      flatKeywords = draft.skillDisplayLines
        .map((line) => line.split(':').slice(1).join(':'))
        .map((s) => s.split(',').map((p) => p.trim()).filter(Boolean))
        .flat()
    } else {
      const rawSkills = draft.skills.map((s) => s.trim()).filter(Boolean)
      const categoryMap: Record<string, string[]> = {}
      const uncategorized: string[] = []
      for (const s of rawSkills) {
        const parts = s.split(':').map((p) => p.trim()).filter(Boolean)
        if (parts.length >= 2) {
          const category = parts[0]
          const item = parts.slice(1).join(':')
          categoryMap[category] = categoryMap[category] ?? []
          if (!categoryMap[category].includes(item)) categoryMap[category].push(item)
        } else {
          if (!uncategorized.includes(s)) uncategorized.push(s)
        }
      }
      displaySkills = [
        ...Object.keys(categoryMap).map((cat) => `${cat}: ${categoryMap[cat].join(', ')}`),
        ...uncategorized,
      ]

      // Keywords used for highlighting should include both raw skills and grouped items
      flatKeywords = Array.from(new Set(rawSkills.concat(...Object.values(categoryMap))))
    }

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

    const headerChildren =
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
            // header spacer already added for split layout; for others keep existing rhythm
            ...(resumeHeaderLayoutId === 'split' ? [] : [new Paragraph({ text: '', spacing: { before: 16, after: 40 } })]),
            sectionHeading('SUMMARY'),
            new Paragraph({
              children: buildHighlightedRuns(draft.summary, 21),
              alignment: AlignmentType.JUSTIFIED,
              spacing: { after: 140 },
            }),
            sectionHeading('TECHNICAL SKILLS'),
              // Render each skill display line as a full-width bullet (not a multi-column grid)
              // displaySkills contains lines like "Frontend: React, TypeScript" or uncategorized skills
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
                `${monthToLabel(item.start)} - ${
                  item.end === 'Present' ? 'Present' : monthToLabel(item.end)
                }`,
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
                  `${monthToLabel(edu.start)} - ${
                    edu.end === 'Present' ? 'Present' : monthToLabel(edu.end)
                  }`,
                ]
                  .filter(Boolean)
                  .join(' | '),
              ),
            ),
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
    const coverText = draft.coverLetter || ''

    try {
      const folderHandle = await downloadHandle.getDirectoryHandle(folderName, { create: true })
      const resumeHandle = await folderHandle.getFileHandle('resume.docx', { create: true })
      const resumeWritable = await resumeHandle.createWritable()
      await resumeWritable.write(blob)
      await resumeWritable.close()

      const pdfHandle = await folderHandle.getFileHandle('resume.pdf', { create: true })
      const pdfWritable = await pdfHandle.createWritable()
      await pdfWritable.write(pdfBlob)
      await pdfWritable.close()

      const coverHandle = await folderHandle.getFileHandle('coverletter.txt', { create: true })
      const coverWritable = await coverHandle.createWritable()
      await coverWritable.write(new Blob([coverText], { type: 'text/plain;charset=utf-8' }))
      await coverWritable.close()

      toast.success(`Saved resume (DOCX + PDF), cover letter to ${folderName}`)
      return
    } catch {
      // writing to persisted handle failed - instruct user to reselect
      toast.error('Unable to write to the selected folder. Please choose the folder again.')
      return
    }
  }

  // cover-letter-specific handler removed: downloads now bundled with `handleDownloadResume`

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="rounded-3xl border border-white/10 bg-slate-950/70 p-6 shadow-soft backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40">
            <FiFileText className="text-base" />
          </div>
          <div>
            <p className="text-xs font-semibold text-indigo-300">Resume tools</p>
            <h1 className="text-2xl font-semibold text-white">Resume & Cover Letter</h1>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Download saves <strong className="text-slate-200">resume.docx</strong>,{' '}
          <strong className="text-slate-200">resume.pdf</strong>, and{' '}
          <strong className="text-slate-200">coverletter.txt</strong> into a subfolder.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-soft backdrop-blur lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">Generation notes</h2>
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
                    Generating...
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
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-indigo-200"
              >
                <FiRefreshCw /> Reset
              </button>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="text-xs font-medium text-slate-300">
              Company name <span className="text-red-400">*</span>
              <input
                value={companyName}
                onChange={(event) => {
                  setCompanyName(event.target.value)
                  markUnsaved()
                }}
                placeholder="Acme Inc"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-slate-300">
              Job title <span className="text-red-400">*</span>
              <input
                value={jobTitle}
                onChange={(event) => {
                  setJobTitle(event.target.value)
                  markUnsaved()
                }}
                placeholder="Senior Frontend Engineer"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-slate-300">
              Resume style
              <select
                value={resumeStyleId}
                onChange={(event) => setResumeStyleId(getResumeTheme(event.target.value).id)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 focus:border-indigo-400 focus:outline-none"
              >
                {Object.values(RESUME_THEMES).map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.label}
                  </option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-slate-500">
                Used for both DOCX and PDF downloads. Saved per user in this browser.
              </span>
            </label>
            <label className="text-xs font-medium text-slate-300">
              Header layout
              <select
                value={resumeHeaderLayoutId}
                onChange={(event) => setResumeHeaderLayoutId(getResumeHeaderLayout(event.target.value))}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 focus:border-indigo-400 focus:outline-none"
              >
                {Object.values(RESUME_HEADER_LAYOUTS).map((layout) => (
                  <option key={layout.id} value={layout.id}>
                    {layout.label}
                  </option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-slate-500">
                Controls alignment/arrangement of name + contact info. Saved per user in this browser.
              </span>
            </label>
            <label className="text-xs font-medium text-slate-300 md:col-span-2">
              Resume prompt focus
              <select
                value={resumeJobType}
                onChange={(event) => {
                  const next = event.target.value
                  setResumeJobType(isResumeJobTypeId(next) ? next : 'default')
                  markUnsaved()
                }}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-[13px] text-slate-100 focus:border-indigo-400 focus:outline-none"
              >
                {RESUME_JOB_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-slate-500">
                Default keeps the original general prompt. Select Custom prompt to enable manual custom AI instructions.
              </span>
            </label>
          </div>
          <label className="mt-3 block text-xs font-medium text-slate-300">
            Custom AI instructions (optional)
            <textarea
              value={customPromptInstructions}
              onChange={(event) => {
                setCustomPromptInstructions(event.target.value)
                markUnsaved()
              }}
              disabled={!isCustomPromptEnabled}
              rows={4}
              placeholder="e.g. Emphasize leadership and mentoring; keep bullets under 40 words; prefer UK spelling; mention ISO 27001 only if in profile..."
              className="mt-2 w-full resize-y rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 hide-scrollbar"
            />
            <span className="mt-1 block font-normal text-slate-500">
              Enabled only when Resume prompt focus is set to Custom prompt. Structured JSON rules still apply.
            </span>
          </label>
          <textarea
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value)
              markUnsaved()
            }}
            rows={6}
            placeholder="Add a target role, job link, or any notes for the AI..."
            className="mt-4 w-full resize-none overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none hide-scrollbar"
          />
          {error && <p className="mt-3 text-xs text-rose-400">{error}</p>}
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={chooseDownloadFolder}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:border-indigo-400 hover:text-white"
            >
              Choose download folder
            </button>
            {downloadHandleName ? (
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span>Folder: <strong className="text-slate-100">{downloadHandleName}</strong></span>
                <button
                  type="button"
                  onClick={clearSavedDownloadFolder}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-1 text-xs font-semibold text-rose-300 transition hover:border-rose-400 hover:text-white"
                >
                  Clear
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-400">No saved download folder (Chrome/Edge only)</span>
            )}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-soft backdrop-blur lg:col-span-2">
          <h2 className="text-base font-semibold text-white">Summary</h2>
          <p className="mt-1 text-xs text-slate-400">Keep this to a single, punchy line.</p>
          <textarea
            value={draft.summary}
            onChange={(event) =>
              updateDraft((prev) => ({ ...prev, summary: event.target.value }))
            }
            placeholder="Professional Summary here..."
            rows={4}
            className="mt-3 w-full resize-none overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none hide-scrollbar"
          />
        </section>

        <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-soft backdrop-blur lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Core skills</h2>
            <span className="text-xs text-slate-400">Add and manage skills</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">Add skills and remove them anytime.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {draft.skills.map((skill, index) => (
              <div
                key={`${skill}-${index}`}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-100"
              >
                <span className="font-semibold">{skill}</span>
                <button
                  type="button"
                  onClick={() =>
                    updateDraft((prev) => ({
                      ...prev,
                      skills: prev.skills.filter((_, idx) => idx !== index),
                    }))
                  }
                  className="text-slate-400 transition hover:text-rose-300"
                >
                  <FiTrash2 />
                </button>
              </div>
            ))}
            {draft.skills.length === 0 && (
              <span className="text-xs text-slate-400">No skills added yet.</span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              value={skillInput}
              onChange={(event) => setSkillInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  const nextSkill = skillInput.trim()
                  if (!nextSkill) return
                  updateDraft((prev) => ({
                    ...prev,
                    skills: [...prev.skills, nextSkill],
                  }))
                  setSkillInput('')
                }
              }}
              placeholder="Add a skill"
              className="min-w-[200px] flex-1 rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const nextSkill = skillInput.trim()
                if (!nextSkill) return
                updateDraft((prev) => ({
                  ...prev,
                  skills: [...prev.skills, nextSkill],
                }))
                setSkillInput('')
              }}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:border-indigo-400 hover:text-white"
            >
              <FiPlus /> Add skill
            </button>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-soft backdrop-blur lg:col-span-2">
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
                  {item.bullets.map((bullet, bulletIndex) => (
                    <div
                      key={`${item.id}-${bulletIndex}`}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/40 px-2 py-1.5"
                    >
                      <span className="text-base leading-none text-indigo-200">•</span>
                      <input
                        value={bullet}
                        onChange={(event) =>
                          updateDraft((prev) => {
                            const next = [...prev.workHistory]
                            const bullets = [...next[index].bullets]
                            bullets[bulletIndex] = event.target.value
                            next[index] = { ...next[index], bullets }
                            return { ...prev, workHistory: next }
                          })
                        }
                        placeholder="Add a key accomplishment here."
                        className="flex-1 bg-transparent px-2 py-1 text-xs text-slate-100 focus:outline-none"
                      />
                      <div className="flex items-center gap-1 text-slate-400">
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => {
                              const next = [...prev.workHistory]
                              const bullets = moveItem(next[index].bullets, bulletIndex, bulletIndex - 1)
                              next[index] = { ...next[index], bullets }
                              return { ...prev, workHistory: next }
                            })
                          }
                          className="transition hover:text-white"
                        >
                          <FiChevronUp />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => {
                              const next = [...prev.workHistory]
                              const bullets = moveItem(next[index].bullets, bulletIndex, bulletIndex + 1)
                              next[index] = { ...next[index], bullets }
                              return { ...prev, workHistory: next }
                            })
                          }
                          className="transition hover:text-white"
                        >
                          <FiChevronDown />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => {
                              const next = [...prev.workHistory]
                              next[index] = {
                                ...next[index],
                                bullets: next[index].bullets.filter((_, idx) => idx !== bulletIndex),
                              }
                              return { ...prev, workHistory: next }
                            })
                          }
                          className="transition hover:text-rose-300"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  ))}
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

        <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-soft backdrop-blur lg:col-span-2">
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

        <section className="rounded-3xl border border-white/10 bg-slate-950/70 p-5 shadow-soft backdrop-blur lg:col-span-2">
          <h2 className="text-base font-semibold text-white">Cover letter</h2>
          <textarea
            value={draft.coverLetter}
            onChange={(event) =>
              updateDraft((prev) => ({ ...prev, coverLetter: event.target.value }))
            }
            rows={6}
            placeholder="Write a short cover letter tailored to the role, highlighting your impact, strengths, and interest in the company."
            className="mt-3 w-full resize-none overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/60 px-4 py-3 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none hide-scrollbar"
          />
        </section>

        <section className="flex flex-wrap items-center gap-3 lg:col-span-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isSaved || !hasGenerated}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-500/80 px-5 py-2 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <LoadingSpinner label="Saving application" />
                Saving...
              </>
            ) : isSaved ? (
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
            disabled={!isSaved || isSaving}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-5 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-indigo-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FiDownload /> Download
          </button>
          {/* cover letter download removed - unified into single Download button */}
        </section>
      </div>
    </div>
  )
}
