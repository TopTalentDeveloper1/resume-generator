import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiArrowLeft, FiEye, FiSave } from 'react-icons/fi'
import { CustomSelect } from '@/shared/ui/CustomSelect'
import { getResumeHeaderLayout, RESUME_HEADER_LAYOUTS, type ResumeHeaderLayoutId } from '@/lib/resumeLayouts'
import { getResumeTheme, RESUME_THEMES, type ResumeStyleId } from '@/lib/resumeStyles'
import { useAuth } from '@/hooks/useAuth'
import toast from 'react-hot-toast'

type PreviewWorkEntry = {
  company: string
  metaRight: string
  title: string
  dateRight: string
  bullets: string[]
}

type PreviewEducationEntry = {
  headline: string
  meta: string
}

type PreviewResume = {
  fullName: string
  titleLine: string
  locationLine: string
  contactLine: string
  summary: string
  skills: string[]
  experience: PreviewWorkEntry[]
  education: PreviewEducationEntry[]
}

const monthToLabel = (value?: string | null) => {
  if (!value) return ''
  if (/^\d{4}-\d{2}$/.test(value)) return value
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(0, 7)
  const [year, month] = value.split('-')
  if (!year || !month) return value
  const date = new Date(Number(year), Number(month) - 1)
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

const mockBulletsFor = (title: string, company: string) => [
  `Led end-to-end delivery for ${company} as ${title}, aligning product, design, and engineering to ship reliable features on tight timelines.`,
  `Designed APIs and data models that improved performance and stability, introducing better query patterns, pagination, and monitoring.`,
  `Built responsive UI components and workflows, improving consistency, accessibility, and maintainability across the product.`,
  `Collaborated with stakeholders to translate ambiguous requirements into clear milestones and measurable outcomes.`,
]

const buildMockSummary = (opts: { fullName: string; titleLine: string; companyCount: number }) => {
  const role = opts.titleLine.trim() || 'software professional'
  const nameOrCandidate = opts.fullName.trim() || 'Candidate'
  const scope =
    opts.companyCount > 1
      ? `across ${opts.companyCount} roles`
      : opts.companyCount === 1
        ? 'in recent roles'
        : 'across product delivery'
  return `${nameOrCandidate} is a ${role} focused on building reliable, scalable systems and polished user experiences ${scope}. Known for translating ambiguous requirements into shippable milestones, improving performance and stability, and collaborating cross-functionally to deliver measurable impact.`
}

const buildMockSkills = (titleLine: string) => {
  const role = titleLine.toLowerCase()
  const base = [
    'Frontend: React, TypeScript, Next.js, Tailwind, Accessibility',
    'Backend: Node.js, Python, REST, GraphQL, Auth',
    'Data: PostgreSQL, Redis, SQL optimization, ETL',
    'Cloud: AWS, Docker, CI/CD, Observability',
  ]
  if (role.includes('data')) {
    return [
      'Data: SQL, Python, ETL, Warehousing, Modeling',
      'Platforms: Airflow, dbt, Spark',
      'Analytics: Dashboards, Metrics, Experimentation',
      'Ops: CI/CD, Monitoring, Cost optimization',
    ]
  }
  if (role.includes('frontend') || role.includes('ui') || role.includes('ux')) {
    return [
      'Frontend: React, TypeScript, Next.js, Tailwind, Accessibility',
      'UI: Component systems, Design tokens, Forms, Performance',
      'Testing: Playwright, Vitest/Jest, E2E + unit',
      'Collaboration: Product delivery, UX handoff, Documentation',
    ]
  }
  if (role.includes('backend') || role.includes('api')) {
    return [
      'Backend: Node.js/Python, REST, GraphQL, Auth',
      'Data: PostgreSQL, Redis, Caching, Queues',
      'Architecture: Services, Observability, Reliability',
      'Ops: Docker, CI/CD, Cloud deployments',
    ]
  }
  return base
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function hexToCss(hexNoHash: string) {
  const v = (hexNoHash ?? '').trim().replace(/^#/, '')
  if (!v) return '#111111'
  return `#${v}`
}

function ResumePaper({
  resume,
  fontScale,
  pagePadding,
  sectionGap,
  themeId,
  headerLayoutId,
}: {
  resume: PreviewResume
  fontScale: number
  pagePadding: number
  sectionGap: number
  themeId: ResumeStyleId
  headerLayoutId: ResumeHeaderLayoutId
}) {
  const theme = useMemo(() => getResumeTheme(themeId), [themeId])
  const styles = useMemo(() => {
    const base = theme.docx.fontFamily
    const fontFamily = `${base}, Inter, system-ui, -apple-system, Segoe UI, sans-serif`

    return {
      fontFamily,
      color: hexToCss(theme.docx.text),
      ['--resume-muted' as string]: hexToCss(theme.docx.mutedText),
      ['--resume-heading' as string]: hexToCss(theme.docx.headingText),
      ['--resume-divider' as string]: hexToCss(theme.docx.divider),
      ['--resume-accent' as string]: hexToCss(theme.docx.accent),
    } as React.CSSProperties
  }, [theme, themeId])

  const headerAlign =
    headerLayoutId === 'left' ? 'left' : headerLayoutId === 'right' ? 'right' : 'center'
  const isSplit = headerLayoutId === 'split'

  return (
    <div
      className="w-full max-w-[860px] rounded-md bg-white shadow-[0_30px_80px_-35px_rgba(0,0,0,0.55)] ring-1 ring-black/5"
      style={{
        ...styles,
        padding: pagePadding,
        fontSize: `${fontScale}px`,
        lineHeight: 1.35,
      }}
    >
      {/* Header */}
      <div className={isSplit ? 'grid grid-cols-[1fr_auto] gap-x-10' : ''}>
        <div style={{ textAlign: isSplit ? 'left' : (headerAlign as 'left' | 'right' | 'center') }}>
          <div
            className="font-semibold tracking-tight"
            style={{
              fontSize: `${Math.round(fontScale * 2.05)}px`,
              lineHeight: 1.12,
              color: 'var(--resume-heading)',
            }}
          >
            {resume.fullName}
          </div>
          {resume.titleLine ? (
            <div className="mt-1" style={{ color: 'var(--resume-muted)', fontSize: `${Math.round(fontScale * 1.05)}px` }}>
              {resume.titleLine}
            </div>
          ) : null}
          {resume.locationLine ? (
            <div className="mt-1" style={{ color: 'var(--resume-muted)' }}>
              {resume.locationLine}
            </div>
          ) : null}
        </div>
        <div
          className={isSplit ? 'text-right' : ''}
          style={{
            textAlign: isSplit ? 'right' : (headerAlign as 'left' | 'right' | 'center'),
            color: 'var(--resume-muted)',
            marginTop: isSplit ? 2 : 8,
            fontSize: `${Math.round(fontScale * 0.95)}px`,
            maxWidth: isSplit ? 320 : undefined,
          }}
        >
          {resume.contactLine}
        </div>
      </div>

      <div className="mt-3" style={{ borderTop: '1px solid var(--resume-divider)' }} />

      {/* Sections (fixed order) */}
      <div className="mt-5" style={{ gap: sectionGap, display: 'grid' }}>
        <section>
          <div className="text-center font-semibold" style={{ color: 'var(--resume-heading)' }}>
            Summary
          </div>
          <div className="mt-2" style={{ borderTop: '1px solid var(--resume-divider)' }} />
          <p className="mt-3 m-0" style={{ color: 'var(--resume-muted)' }}>
            {resume.summary}
          </p>
        </section>

        <section>
          <div className="text-center font-semibold" style={{ color: 'var(--resume-heading)' }}>
            Technical Skills
          </div>
          <div className="mt-2" style={{ borderTop: '1px solid var(--resume-divider)' }} />
          <ul className="mt-3 m-0 list-disc space-y-1 pl-5" style={{ color: 'var(--resume-muted)' }}>
            {resume.skills.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        <section>
          <div className="text-center font-semibold" style={{ color: 'var(--resume-heading)' }}>
            Experience
          </div>
          <div className="mt-2" style={{ borderTop: '1px solid var(--resume-divider)' }} />
          <div className="mt-3 grid gap-4">
            {resume.experience.map((job) => (
              <div key={`${job.company}-${job.title}`}>
                <div className="grid grid-cols-[1fr_auto] gap-x-6">
                  <div className="font-semibold" style={{ color: 'var(--resume-heading)' }}>
                    {job.company}
                  </div>
                  <div style={{ color: 'var(--resume-muted)' }}>{job.metaRight}</div>
                </div>
                <div className="mt-1 grid grid-cols-[1fr_auto] gap-x-6">
                  <div className="font-medium" style={{ color: 'var(--resume-heading)' }}>
                    {job.title}
                  </div>
                  <div style={{ color: 'var(--resume-muted)' }}>{job.dateRight}</div>
                </div>
                <ul className="mt-2 list-disc space-y-1.5 pl-5" style={{ color: 'var(--resume-muted)' }}>
                  {job.bullets.map((b, idx) => (
                    <li key={`${job.company}-${idx}`}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="text-center font-semibold" style={{ color: 'var(--resume-heading)' }}>
            Education
          </div>
          <div className="mt-2" style={{ borderTop: '1px solid var(--resume-divider)' }} />
          <div className="mt-3 grid gap-3">
            {resume.education.map((edu, idx) => (
              <div key={`${edu.headline}-${idx}`}>
                <div className="font-semibold" style={{ color: 'var(--resume-heading)' }}>
                  {edu.headline}
                </div>
                <div style={{ color: 'var(--resume-muted)' }}>{edu.meta}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export default function ResumeStylePreview() {
  const navigate = useNavigate()
  const { profile, companies, educations } = useAuth()
  const [resumeStyleId, setResumeStyleId] = useState<ResumeStyleId>('modern')
  const [resumeHeaderLayoutId, setResumeHeaderLayoutId] = useState<ResumeHeaderLayoutId>('centered')
  const [pagePadding, setPagePadding] = useState(46)
  const [sectionGap, setSectionGap] = useState(18)
  const [fontScale, setFontScale] = useState(11)
  const previewViewportRef = useRef<HTMLDivElement | null>(null)
  const [previewScale, setPreviewScale] = useState(1)

  useEffect(() => {
    const profileId = profile?.id
    if (!profileId) return
    try {
      setResumeStyleId(getResumeTheme(localStorage.getItem(`resumeStyle:${profileId}`)).id)
      setResumeHeaderLayoutId(getResumeHeaderLayout(localStorage.getItem(`resumeHeaderLayout:${profileId}`)))
    } catch {
      // ignore
    }
  }, [profile?.id])

  useEffect(() => {
    const el = previewViewportRef.current
    if (!el) return
    if (typeof ResizeObserver === 'undefined') return

    const targetWidth = 920 // current paper wrapper width on desktop
    const compute = () => {
      const w = el.clientWidth
      if (!w) return
      // Allow smaller scales on narrow devices while keeping the preview legible.
      const next = Math.min(1, Math.max(0.32, w / targetWidth))
      setPreviewScale(next)
    }

    compute()
    const ro = new ResizeObserver(() => compute())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const previewResume = useMemo<PreviewResume>(() => {
    const fullName = [profile?.first_name, profile?.middle_name, profile?.last_name].filter(Boolean).join(' ').trim()
    const titleLine = (profile?.role_title ?? '').trim()
    const locationLine = (profile?.location ?? '').trim()
    const contactLine = [profile?.phone_number, profile?.email, profile?.linkedin_url]
      .filter((v): v is string => Boolean(v && v.trim()))
      .join('  ·  ')

    const experience: PreviewWorkEntry[] = (companies ?? []).map((c) => {
      const company = (c.company_name ?? '').trim() || 'Company'
      const title = (c.title ?? '').trim() || 'Role'
      const start = monthToLabel(c.start_date)
      const end = c.is_current ? 'Present' : monthToLabel(c.end_date)
      const dateRight = [start, end].filter(Boolean).join(' – ')
      const metaRight = [c.location ?? '', workModeLabel(c.work_mode ?? null)].filter(Boolean).join(' | ')
      return {
        company,
        metaRight,
        title,
        dateRight,
        bullets: mockBulletsFor(title, company),
      }
    })

    const education: PreviewEducationEntry[] = (educations ?? []).map((e) => {
      const degree = (e.degree ?? '').trim()
      const field = (e.field_of_study ?? '').trim()
      const headline = `${degree}${degree && field ? ' in ' : ''}${field}`.trim() || 'Education'
      const start = monthToLabel(e.start_date)
      const end = e.is_current ? 'Present' : monthToLabel(e.end_date)
      const meta = [
        [e.school_name ?? '', e.location ?? ''].filter(Boolean).join(' | '),
        [start, end].filter(Boolean).join(' – '),
      ]
        .filter(Boolean)
        .join(' · ')
      return { headline, meta }
    })

    return {
      fullName: fullName || profile?.email || 'Candidate',
      titleLine,
      locationLine,
      contactLine,
      summary: buildMockSummary({
        fullName: fullName || profile?.email || 'Candidate',
        titleLine,
        companyCount: experience.length,
      }),
      skills: buildMockSkills(titleLine),
      experience: experience.length > 0 ? experience : [
        {
          company: 'Company',
          metaRight: 'Remote',
          title: 'Role',
          dateRight: '2024 – Present',
          bullets: mockBulletsFor('Role', 'Company'),
        },
      ],
      education,
    }
  }, [profile, companies, educations])

  const handleSaveStyle = () => {
    const profileId = profile?.id
    if (!profileId) return
    try {
      localStorage.setItem(`resumeStyle:${profileId}`, resumeStyleId)
      localStorage.setItem(`resumeHeaderLayout:${profileId}`, resumeHeaderLayoutId)
      toast.success('Resume style saved.')
    } catch {
      toast.error('Unable to save style in this browser.')
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-5 flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">Resume preview</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-app-fg">Design & style preview</h1>
          <p className="mt-1 text-sm text-app-fg-muted">
            Uses your real profile + companies + education. Bullets are mock for preview.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="hidden items-center gap-2 text-xs text-app-fg-muted sm:flex">
            <FiEye className="text-sm text-app-accent-bright/80" aria-hidden />
            Live preview
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/resume-builder')}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/40 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-white"
            >
              <FiArrowLeft /> Back
            </button>
            <button
              type="button"
              onClick={handleSaveStyle}
              className="inline-flex items-center gap-2 rounded-full bg-indigo-500/80 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <FiSave /> Save & apply
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <aside className="ui-card h-fit">
          <h2 className="text-base font-semibold text-white">Design & Font</h2>
          <div className="mt-4 space-y-4">
            <label className="block text-xs font-medium text-slate-300">
              Resume style
              <CustomSelect
                className="mt-2"
                value={resumeStyleId}
                onChange={(next) => setResumeStyleId(getResumeTheme(next).id)}
                options={Object.values(RESUME_THEMES).map((theme) => ({
                  value: theme.id,
                  label: theme.label,
                }))}
              />
            </label>

            <label className="block text-xs font-medium text-slate-300">
              Header layout
              <CustomSelect
                className="mt-2"
                value={resumeHeaderLayoutId}
                onChange={(next) => setResumeHeaderLayoutId(getResumeHeaderLayout(next))}
                options={Object.values(RESUME_HEADER_LAYOUTS).map((layout) => ({
                  value: layout.id,
                  label: layout.label,
                }))}
              />
            </label>

            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Page margins</p>
              <div className="mt-3 flex items-center gap-3">
                <input
                  type="range"
                  min={24}
                  max={70}
                  value={pagePadding}
                  onChange={(e) => setPagePadding(clamp(Number(e.target.value), 24, 70))}
                  className="w-full accent-indigo-400"
                />
                <span className="w-12 text-right text-xs text-slate-300">{pagePadding}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Section spacing</p>
              <div className="mt-3 flex items-center gap-3">
                <input
                  type="range"
                  min={10}
                  max={34}
                  value={sectionGap}
                  onChange={(e) => setSectionGap(clamp(Number(e.target.value), 10, 34))}
                  className="w-full accent-indigo-400"
                />
                <span className="w-12 text-right text-xs text-slate-300">{sectionGap}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Font size</p>
              <div className="mt-3 flex items-center gap-3">
                <input
                  type="range"
                  min={10}
                  max={13}
                  value={fontScale}
                  onChange={(e) => setFontScale(clamp(Number(e.target.value), 10, 13))}
                  className="w-full accent-indigo-400"
                />
                <span className="w-12 text-right text-xs text-slate-300">{fontScale}</span>
              </div>
            </div>
          </div>
        </aside>

        <section className="ui-card overflow-hidden">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Preview</h2>
              <p className="mt-1 text-xs text-slate-400">Adjust settings to see the resume style update.</p>
            </div>
          </div>
          <div
            ref={previewViewportRef}
            className="mt-5 overflow-auto rounded-2xl border border-white/10 bg-slate-950/35 p-3 sm:p-6 app-scrollbar"
          >
            <div className="mx-auto flex justify-center py-2">
              <div
                style={{
                  width: 920,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top center',
                }}
              >
                <ResumePaper
                  resume={previewResume}
                  fontScale={fontScale}
                  pagePadding={pagePadding}
                  sectionGap={sectionGap}
                  themeId={resumeStyleId}
                  headerLayoutId={resumeHeaderLayoutId}
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

