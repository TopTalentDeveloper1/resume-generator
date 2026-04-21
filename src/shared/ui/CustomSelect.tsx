import { useRef, useState } from 'react'
import { FiChevronDown } from 'react-icons/fi'

export type CustomSelectOption = { value: string; label: string }

type CustomSelectProps = {
  value: string
  onChange: (value: string) => void
  options: CustomSelectOption[]
  disabled?: boolean
  /** Extra classes on the root (e.g. `mt-2`) */
  className?: string
}

export function CustomSelect({ value, onChange, options, disabled, className }: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const selectedLabel = options.find((o) => o.value === value)?.label ?? options[0]?.label ?? ''

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false)
        }
      }}
      className={['relative', className].filter(Boolean).join(' ')}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-app-border-subtle bg-app-elevated/90 px-4 py-2.5 text-[13px] text-app-fg shadow-sm transition hover:border-app-accent/35 focus:border-app-accent/50 focus:outline-none focus:ring-2 focus:ring-app-accent/25 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="truncate pr-2 text-left">{selectedLabel}</span>
        <FiChevronDown
          className={`shrink-0 text-sm text-app-fg-muted transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-[100] mt-2 max-h-64 overflow-y-auto rounded-2xl border border-app-border bg-app-depth p-1 shadow-2xl ring-1 ring-black/50 app-scrollbar"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              onMouseDown={(event) => {
                event.preventDefault()
                onChange(option.value)
                setOpen(false)
              }}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              className={`flex w-full cursor-pointer items-center rounded-xl px-3 py-2 text-left text-sm transition ${
                value === option.value
                  ? 'bg-app-accent/15 text-app-accent-bright'
                  : 'text-app-fg hover:bg-app-elevated'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
