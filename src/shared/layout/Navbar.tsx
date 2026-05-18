import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  FiBriefcase,
  FiCalendar,
  FiFileText,
  FiGrid,
  FiLock,
  FiLogOut,
  FiMenu,
  FiMoon,
  FiShield,
  FiSun,
  FiUser,
  FiX,
} from 'react-icons/fi'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/context/ThemeContext'

const linkBase =
  'rounded-full px-4 py-1.5 text-sm font-medium transition hover:bg-app-elevated hover:text-app-fg'
const linkActive = 'bg-app-accent/12 text-app-accent-bright ring-1 ring-app-accent/25 shadow-sm'
const linkInactive = 'text-app-fg-muted'

export default function Navbar() {
  const { profile, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!isMenuOpen) return
    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [isMenuOpen])

  if (!profile) return null

  const displayName = (profile.first_name ?? '').trim() || 'Account'
  const isAdmin = profile.role === 'admin'
  const isPending = !profile.approved_status && !isAdmin
  const isHomeActive = location.pathname === '/' || location.pathname === '/pending'
  return (
    <nav className="app-chrome app-chrome--nav fixed top-0 left-0 right-0 z-30 border-b border-white/[0.08] bg-app-surface/45 shadow-app-soft backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter]:bg-app-surface/40">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/30 to-cyan-500/20 ring-1 ring-app-accent/35 dark:text-indigo-100 text-indigo-600">
            <FiGrid className="text-base" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              <span className="app-logo-gradient">AI Resume Hub</span>
            </p>
          </div>
        </div>
        <div className="hidden items-center gap-1.5 md:flex">
          <NavLink
            to="/"
            className={() => `${linkBase} ${isHomeActive ? linkActive : linkInactive}`}
            end
          >
            <span className="inline-flex items-center gap-2">
              <FiGrid /> Home
            </span>
          </NavLink>
          <NavLink
            to="/resume-builder"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            <span className="inline-flex items-center gap-2">
              <FiFileText /> Resume
            </span>
          </NavLink>
          <NavLink
            to="/applied-history"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            <span className="inline-flex items-center gap-2">
              <FiBriefcase /> Applied jobs
            </span>
          </NavLink>
          <NavLink
            to="/calendar"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            <span className="inline-flex items-center gap-2">
              <FiCalendar /> Calendar
            </span>
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}>
              <span className="inline-flex items-center gap-2">
                <FiShield /> Admin
              </span>
            </NavLink>
          )}
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex cursor-pointer items-center justify-center rounded-full border border-app-border-subtle bg-app-elevated/60 p-2 text-app-fg transition hover:border-app-accent/35 hover:text-app-accent-bright"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <FiSun className="text-sm" /> : <FiMoon className="text-sm" />}
          </button>
          <button
            type="button"
            onClick={() => setIsMobileOpen((prev) => !prev)}
            className="inline-flex cursor-pointer items-center justify-center rounded-full border border-app-border-subtle bg-app-elevated/60 p-2 text-app-fg transition hover:border-app-accent/35 hover:text-app-accent-bright"
            aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileOpen}
          >
            {isMobileOpen ? <FiX /> : <FiMenu />}
          </button>
        </div>
        <div ref={menuRef} className="relative hidden items-center gap-3 md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex cursor-pointer items-center justify-center rounded-full border border-app-border-subtle bg-app-elevated/60 p-2 text-app-fg transition hover:border-app-accent/35 hover:text-app-accent-bright"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <FiSun className="text-sm" /> : <FiMoon className="text-sm" />}
          </button>
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className="cursor-pointer rounded-full px-3 py-1 text-sm font-medium text-app-fg-muted transition hover:bg-app-elevated hover:text-app-fg"
          >
            {displayName}
          </button>
          {isMenuOpen && (
            <div className="absolute left-0 top-full z-[70] mt-3 w-56 rounded-2xl border border-app-border bg-app-depth/95 p-2 shadow-2xl ring-1 ring-black/40 backdrop-blur-xl">
              <NavLink
                to="/profile"
                onClick={() => setIsMenuOpen(false)}
                className={({ isActive }) =>
                  `flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    isActive ? 'bg-app-accent/12 text-app-accent-bright' : 'text-app-fg hover:bg-app-elevated'
                  }`
                }
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <FiUser /> Profile
                </span>
              </NavLink>
              <NavLink
                to="/change-password"
                onClick={() => setIsMenuOpen(false)}
                className={({ isActive }) =>
                  `flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    isActive ? 'bg-app-accent/12 text-app-accent-bright' : 'text-app-fg hover:bg-app-elevated'
                  }`
                }
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <FiLock /> Change password
                </span>
              </NavLink>
              <button
                type="button"
                onClick={() => signOut()}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-app-fg transition hover:bg-app-elevated"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <FiLogOut /> Sign out
                </span>
              </button>
            </div>
          )}
          {isAdmin && (
            <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-600 ring-1 ring-indigo-400/35 dark:bg-indigo-500/20 dark:text-indigo-200">
              Admin
            </span>
          )}
          {isPending ? (
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-400/35 dark:bg-amber-500/20 dark:text-amber-100">
              Awaiting approval
            </span>
          ) : (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-100">
              Approved
            </span>
          )}
        </div>
      </div>
      {isMobileOpen && (
        <div className="border-t border-white/[0.08] bg-app-surface/55 px-4 py-4 backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter]:bg-app-surface/45 sm:px-6 md:hidden">
          <div className="grid gap-1.5">
            <NavLink
              to="/"
              className={() => `${linkBase} ${isHomeActive ? linkActive : linkInactive}`}
              end
              onClick={() => setIsMobileOpen(false)}
            >
              <span className="inline-flex items-center gap-2">
                <FiGrid /> Home
              </span>
            </NavLink>
            <NavLink
              to="/resume-builder"
              className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
              onClick={() => setIsMobileOpen(false)}
            >
              <span className="inline-flex items-center gap-2">
                <FiFileText /> Resume
              </span>
            </NavLink>
            <NavLink
              to="/applied-history"
              className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
              onClick={() => setIsMobileOpen(false)}
            >
              <span className="inline-flex items-center gap-2">
                <FiBriefcase /> Applied jobs
              </span>
            </NavLink>
            <NavLink
              to="/calendar"
              className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
              onClick={() => setIsMobileOpen(false)}
            >
              <span className="inline-flex items-center gap-2">
                <FiCalendar /> Calendar
              </span>
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
                onClick={() => setIsMobileOpen(false)}
              >
                <span className="inline-flex items-center gap-2">
                  <FiShield /> Admin
                </span>
              </NavLink>
            )}
          </div>
          <div className="mt-4 rounded-2xl border border-app-border-subtle bg-app-elevated/70 p-3">
            <p className="text-xs font-semibold text-app-fg">
              {displayName}
            </p>
            <div className="mt-3 grid gap-1">
              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-app-accent/12 text-app-accent-bright' : 'text-app-fg hover:bg-app-elevated'
                  }`
                }
                onClick={() => setIsMobileOpen(false)}
              >
                <FiUser /> Profile
              </NavLink>
              <NavLink
                to="/change-password"
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-app-accent/12 text-app-accent-bright' : 'text-app-fg hover:bg-app-elevated'
                  }`
                }
                onClick={() => setIsMobileOpen(false)}
              >
                <FiLock /> Change password
              </NavLink>
              <button
                type="button"
                onClick={() => {
                  setIsMobileOpen(false)
                  signOut()
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-app-fg transition hover:bg-app-elevated"
              >
                <FiLogOut /> Sign out
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {isAdmin && (
                <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200 ring-1 ring-indigo-400/35">
                  Admin
                </span>
              )}
              {isPending ? (
                <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-400/35">
                  Awaiting approval
                </span>
              ) : (
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-100 ring-1 ring-emerald-400/35">
                  Approved
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  )
}
