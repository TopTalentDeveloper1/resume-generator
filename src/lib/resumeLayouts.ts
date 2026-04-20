export type ResumeHeaderLayoutId = 'centered' | 'left' | 'right' | 'split'

export type ResumeHeaderLayout = {
  id: ResumeHeaderLayoutId
  label: string
  description: string
}

export const RESUME_HEADER_LAYOUTS: Record<ResumeHeaderLayoutId, ResumeHeaderLayout> = {
  centered: {
    id: 'centered',
    label: 'Centered (classic)',
    description: 'Name + title + location + contact centered on top.',
  },
  left: {
    id: 'left',
    label: 'Left-aligned (modern ATS-friendly)',
    description: 'Left aligned header for a clean, scannable layout.',
  },
  right: {
    id: 'right',
    label: 'Right-aligned',
    description: 'Right aligned header for a clean, minimal look.',
  },
  split: {
    id: 'split',
    label: 'Split (name left, contact right)',
    description: 'Two-column header: identity on left, contact on right.',
  },
}

export const DEFAULT_RESUME_HEADER_LAYOUT_ID: ResumeHeaderLayoutId = 'centered'

export function getResumeHeaderLayout(id?: string | null): ResumeHeaderLayoutId {
  const key = (id ?? '').trim() as ResumeHeaderLayoutId
  return (key in RESUME_HEADER_LAYOUTS ? key : DEFAULT_RESUME_HEADER_LAYOUT_ID) as ResumeHeaderLayoutId
}

