import type { CSSProperties } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Toaster, ToastBar, type DefaultToastOptions, type Toast } from 'react-hot-toast'

const DEFAULT_MS = 4500
const SUCCESS_MS = 3200
const ERROR_MS = 4800

const toastOptions: DefaultToastOptions = {
  duration: DEFAULT_MS,
  className: '!bg-transparent !p-0 !shadow-none !max-w-none',
  style: {
    background: 'transparent',
    boxShadow: 'none',
    padding: 0,
    color: 'inherit',
    maxWidth: 'none',
    /** Let inner panel control width so toasts stay wide (snackbar), not a tall narrow column */
    width: 'auto',
  },
  success: {
    duration: SUCCESS_MS,
    iconTheme: { primary: '#34d399', secondary: '#131d33' },
  },
  error: {
    duration: ERROR_MS,
    iconTheme: { primary: '#fb7185', secondary: '#131d33' },
  },
  loading: {
    iconTheme: { primary: '#8b9dff', secondary: '#131d33' },
  },
  blank: {
    duration: DEFAULT_MS,
    iconTheme: { primary: '#94a3c8', secondary: '#131d33' },
  },
}

function resolveDurationMs(t: Toast): number {
  if (typeof t.duration === 'number' && t.duration !== Number.POSITIVE_INFINITY) {
    return t.duration
  }
  if (t.type === 'success') return SUCCESS_MS
  if (t.type === 'error') return ERROR_MS
  return DEFAULT_MS
}

function AppToastInner({ toast }: { toast: Toast }) {
  const dur = resolveDurationMs(toast)
  const [isHovering, setIsHovering] = useState(false)
  const [pausedMs, setPausedMs] = useState(0)
  const pauseStartRef = useRef<number | null>(null)

  useEffect(() => {
    setIsHovering(false)
    setPausedMs(0)
    pauseStartRef.current = null
  }, [toast.id])

  const effectivePausedMs =
    pausedMs + (isHovering && pauseStartRef.current ? Date.now() - pauseStartRef.current : 0)
  const elapsedMs = Math.max(0, Date.now() - toast.createdAt - effectivePausedMs)
  const delayMs = -Math.min(elapsedMs, dur)

  const barStyle: CSSProperties = {
    transformOrigin: 'left center',
    animationName: 'app-toast-progress-shrink',
    animationDuration: `${dur}ms`,
    animationTimingFunction: 'linear',
    animationFillMode: 'forwards',
    animationDelay: `${delayMs}ms`,
    animationPlayState: isHovering ? 'paused' : 'running',
  }

  return (
    <ToastBar toast={toast} position="bottom-right">
      {({ icon, message }) => (
        <div
          className="app-toast-panel relative w-[min(calc(100vw-1.5rem),26rem)] max-w-[min(calc(100vw-1.5rem),26rem)] overflow-hidden rounded-3xl border border-[#2a3a5c]/90 bg-[#131d33]/95 px-4 pt-3.5 pb-4 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.55)] ring-1 ring-[#6366f1]/12 backdrop-blur-md sm:px-5 sm:pt-4 sm:pb-[1.125rem]"
          style={{ minWidth: 'min(18rem, calc(100vw - 1.5rem))' }}
          onMouseEnter={() => {
            setIsHovering(true)
            pauseStartRef.current = Date.now()
          }}
          onMouseLeave={() => {
            if (pauseStartRef.current) {
              const delta = Date.now() - pauseStartRef.current
              setPausedMs((prev) => prev + Math.max(0, delta))
            }
            pauseStartRef.current = null
            setIsHovering(false)
          }}
        >
          <div className="flex items-center gap-3.5">
            <span className="shrink-0 [&>div]:flex">{icon}</span>
            {/*
              Library message uses pre-line + narrow box → ugly word-stacking.
              Force normal wrap inside a readable snackbar width.
            */}
            <div className="app-toast-message min-w-0 flex-1 text-left text-sm leading-relaxed tracking-tight text-[#eef2ff] [&>div]:!whitespace-normal [&>div]:!text-left [&>div]:leading-relaxed">
              {message}
            </div>
          </div>
          <div
            className="app-toast-progress-track pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-[#1a2742]"
            aria-hidden
          >
            <div
              className="app-toast-progress-bar h-full w-full bg-gradient-to-r from-[#8b9dff] via-[#67e8f9] to-[#5eead4]"
              style={barStyle}
            />
          </div>
        </div>
      )}
    </ToastBar>
  )
}

/** Global toast host: bottom-right, themed for app surfaces, optional progress bar (matches dismiss timer). */
export function AppToaster() {
  return (
    <Toaster
      position="bottom-right"
      gutter={10}
      toastOptions={toastOptions}
      containerStyle={{
        top: 'auto',
        left: 'auto',
        /** Just above fixed footer (py-3 + links; may wrap). Not the main content `pb-5.75rem` padding. */
        bottom: 'calc(3.75rem + env(safe-area-inset-bottom, 0px) + 8px)',
        right: 'max(12px, env(safe-area-inset-right, 0px))',
      }}
      containerClassName="app-toaster-host"
    >
      {(t) => <AppToastInner toast={t} />}
    </Toaster>
  )
}
