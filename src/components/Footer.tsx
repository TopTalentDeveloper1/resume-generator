import { FiMail } from 'react-icons/fi'
import { SiTelegram } from 'react-icons/si'

const CONTACT_EMAIL = 'daniel.lee90116@gmail.com'
const TELEGRAM_HANDLE = 'toptalentdeveloper3'
const TELEGRAM_URL = 'https://t.me/toptalentdeveloper3'

/** First year this product is represented in the UI; extends through the current calendar year. */
const COPYRIGHT_FROM_YEAR = 2026

const formatCopyrightYears = () => {
  const nowYear = new Date().getFullYear()
  if (nowYear <= COPYRIGHT_FROM_YEAR) {
    return `© ${COPYRIGHT_FROM_YEAR}`
  }
  return `© ${COPYRIGHT_FROM_YEAR}–${nowYear}`
}

export default function Footer() {
  return (
    <footer className="fixed bottom-0 left-0 right-0 z-10 border-t border-white/10 bg-slate-950/90 px-6 py-3 text-xs text-slate-500 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-row flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:gap-x-8">
        <span className="text-slate-500">
          {formatCopyrightYears()}
          <span className="text-slate-600"> · All rights reserved</span>
        </span>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex items-center gap-1.5 text-slate-400 transition hover:text-indigo-300"
        >
          <FiMail className="shrink-0 text-indigo-300/80" aria-hidden />
          <span>{CONTACT_EMAIL}</span>
        </a>
        <a
          href={TELEGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-slate-400 transition hover:text-indigo-300"
        >
          <SiTelegram className="shrink-0 text-sky-400/90" aria-hidden />
          <span>@{TELEGRAM_HANDLE}</span>
        </a>
      </div>
    </footer>
  )
}
