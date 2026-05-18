import { useEffect, useMemo, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type ModalSize = 'md' | 'lg'

const SIZE_CLASS: Record<ModalSize, string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
}

export function Modal({
  open,
  title,
  eyebrow,
  description,
  size = 'md',
  onClose,
  children,
  footer,
  ariaLabel,
}: {
  open: boolean
  title: string
  eyebrow?: string
  description?: string
  size?: ModalSize
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  ariaLabel?: string
}) {
  const canUseDom = typeof document !== 'undefined'

  useEffect(() => {
    if (!open || !canUseDom) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [canUseDom, open])

  useEffect(() => {
    if (!open || !canUseDom) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [canUseDom, onClose, open])

  const content = useMemo(() => {
    if (!open) return null
    return (
      <div
        className="fixed inset-0 z-50 flex min-h-[100dvh] items-center justify-center bg-app-canvas/80 px-4 py-6 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title}
      >
        <button
          type="button"
          className="fixed inset-0 cursor-default"
          aria-label="Close modal"
          onClick={onClose}
        />
        <div
          className={`relative w-full ${SIZE_CLASS[size]} max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-3xl border border-app-border bg-app-surface p-5 shadow-app-card app-scrollbar`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {eyebrow && (
                <p className="text-xs font-semibold uppercase tracking-wide text-app-accent-bright/90">{eyebrow}</p>
              )}
              <h2 className="mt-1 text-lg font-semibold text-app-fg">{title}</h2>
              {description && <p className="mt-2 text-sm leading-relaxed text-app-fg-muted">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-full border border-app-border px-3 py-1.5 text-xs font-semibold text-app-fg-muted transition hover:border-app-accent/50 hover:text-app-fg"
            >
              Close
            </button>
          </div>

          <div className="mt-4">{children}</div>

          {footer ? <div className="mt-5">{footer}</div> : null}
        </div>
      </div>
    )
  }, [ariaLabel, children, description, eyebrow, onClose, open, size, title])

  if (!canUseDom) return null
  if (!content) return null
  return createPortal(content, document.body)
}

