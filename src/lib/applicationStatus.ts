import type { ApplicationStatus } from '../types'

export type ApplicationStatusOption = {
  id: ApplicationStatus
  label: string
  /** Short hint for the detail page / tooltips */
  description?: string
}

export const APPLICATION_STATUS_OPTIONS: ApplicationStatusOption[] = [
  {
    id: 'applied',
    label: 'Applied',
    description: 'You submitted the application; no decision yet.',
  },
  {
    id: 'screening',
    label: 'Screening',
    description: 'Employer is reviewing your profile, resume, or basics before interviews.',
  },
  {
    id: 'intro_call',
    label: 'Intro / phone screen',
    description: 'Short recruiter or hiring-manager intro, expectations, timeline, light fit check.',
  },
  {
    id: 'take_home',
    label: 'Take-home assignment',
    description: 'Project or write-up you complete at home (often time-boxed).',
  },
  {
    id: 'assessment',
    label: 'Online assessment',
    description: 'Timed tests, multiple-choice, coding platforms, or structured exercises (not a full interview loop).',
  },
  {
    id: 'technical',
    label: 'Technical interview',
    description: 'Coding, system design, debugging, stack depth, architecture.',
  },
  {
    id: 'behavioral',
    label: 'Behavioral interview',
    description: 'STAR-style stories, teamwork, conflict, leadership, culture fit.',
  },
  {
    id: 'final_round',
    label: 'Final round',
    description: 'Last interviews (often exec, panel, or bar-raiser) before a decision.',
  },
  { id: 'offer', label: 'Offer', description: 'Verbal or written offer extended or under negotiation.' },
  {
    id: 'rejected',
    label: 'Rejected (no interviews)',
    description: 'Stopped before real interview rounds (ATS, resume screen, “not moving forward” without interviews).',
  },
  {
    id: 'failed',
    label: 'Failed (after interviews)',
    description: 'You interviewed but were not selected (post-loop rejection).',
  },
  { id: 'withdrawn', label: 'Withdrawn', description: 'You withdrew or declined to continue.' },
]

const OPTION_IDS = new Set<string>(APPLICATION_STATUS_OPTIONS.map((o) => o.id))

export function isSelectableApplicationStatus(value: string): value is ApplicationStatus {
  return OPTION_IDS.has(value)
}

export function applicationStatusLabel(status: ApplicationStatus | string): string {
  return APPLICATION_STATUS_OPTIONS.find((o) => o.id === status)?.label ?? String(status)
}

export function applicationStatusDescription(status: ApplicationStatus | string): string | undefined {
  return APPLICATION_STATUS_OPTIONS.find((o) => o.id === status)?.description
}

/** Tailwind classes for status pills — theme-aware via global CSS overrides in index.css */
const STATUS_PILL_CLASSES: Record<ApplicationStatus | 'interviewing', string> = {
  applied:      'border-sky-500/35     bg-sky-950/55     text-sky-100     ring-1 ring-sky-500/15',
  screening:    'border-cyan-500/35    bg-cyan-950/50    text-cyan-100    ring-1 ring-cyan-500/15',
  intro_call:   'border-blue-500/35    bg-blue-950/50    text-blue-100    ring-1 ring-blue-500/15',
  take_home:    'border-violet-500/35  bg-violet-950/50  text-violet-100  ring-1 ring-violet-500/15',
  assessment:   'border-purple-500/35  bg-purple-950/50  text-purple-100  ring-1 ring-purple-500/15',
  technical:    'border-indigo-500/40  bg-indigo-950/55  text-indigo-100  ring-1 ring-indigo-400/20',
  behavioral:   'border-teal-500/35    bg-teal-950/50    text-teal-100    ring-1 ring-teal-500/15',
  final_round:  'border-amber-500/40   bg-amber-950/45   text-amber-100   ring-1 ring-amber-500/20',
  offer:        'border-emerald-500/40 bg-emerald-950/50 text-emerald-100 ring-1 ring-emerald-400/25',
  rejected:     'border-rose-500/35    bg-rose-950/45    text-rose-100    ring-1 ring-rose-500/15',
  failed:       'border-red-500/45     bg-red-950/50     text-red-100     ring-1 ring-red-500/20',
  withdrawn:    'border-slate-500/35   bg-slate-900/80   text-slate-300   ring-1 ring-slate-400/15',
  interviewing: 'border-slate-500/30   bg-slate-800/70   text-slate-300   ring-1 ring-slate-400/10',
}

export function applicationStatusPillClass(status: ApplicationStatus | string): string {
  const key = status as ApplicationStatus | 'interviewing'
  return STATUS_PILL_CLASSES[key] ?? 'border-app-border bg-app-elevated text-app-fg-muted ring-1 ring-app-border/50'
}
