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
    <footer className="app-chrome app-chrome--footer fixed bottom-0 left-0 right-0 z-20 border-t border-white/[0.08] bg-app-surface/45 px-4 py-3 text-xs text-app-fg-muted shadow-[0_-12px_40px_-14px_rgba(0,0,0,0.4)] backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter]:bg-app-surface/40 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-row flex-wrap items-center justify-center gap-x-6 gap-y-2 sm:gap-x-10">
        <span>
          {formatCopyrightYears()}
          <span className="text-app-fg-muted/70"> · All rights reserved</span>
        </span>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex items-center gap-1.5 text-app-fg-muted transition hover:text-app-accent-bright"
        >
          <FiMail className="shrink-0 text-app-accent/90" aria-hidden />
          <span className="break-all">{CONTACT_EMAIL}</span>
        </a>
        <a
          href={TELEGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-app-fg-muted transition hover:text-app-accent-bright"
        >
          <SiTelegram className="shrink-0 text-app-accent/80" aria-hidden />
          <span className="break-all">@{TELEGRAM_HANDLE}</span>
        </a>
      </div>
    </footer>
  )
}
