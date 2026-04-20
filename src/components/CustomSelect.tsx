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
        className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-slate-900 px-4 py-2.5 text-[13px] text-slate-100 transition focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400/50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="truncate pr-2 text-left">{selectedLabel}</span>
        <FiChevronDown
          className={`shrink-0 text-sm text-slate-400 transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-[100] mt-2 max-h-64 overflow-y-auto rounded-2xl border border-white/15 bg-slate-900 p-1 shadow-2xl ring-1 ring-black/40 app-scrollbar"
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
              className={`flex w-full items-center rounded-xl px-3 py-2 text-left text-sm transition ${
                value === option.value ? 'bg-white/10 text-white' : 'text-slate-200 hover:bg-white/10'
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
