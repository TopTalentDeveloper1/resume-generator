import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { PublicOnly, RequireAdmin, RequireApproved, RequireAuth } from '@/shared/guards'
import Footer from '@/shared/layout/Footer'
import Navbar from '@/shared/layout/Navbar'
import LoadingSpinner from '@/shared/ui/LoadingSpinner'
import { useAuth } from './hooks/useAuth'
import Admin from './pages/Admin'
import AppliedJobDetail from './pages/AppliedJobDetail'
import AppliedJobHistory from './pages/AppliedJobHistory'
import ChangePassword from './pages/ChangePassword'
import Calendar from './pages/Calendar'
import Home from './pages/Home'
import PendingApproval from './pages/PendingApproval'
import Profile from './pages/Profile'
import ResumeBuilder from './pages/ResumeBuilder'
import ResumeStylePreview from './pages/ResumeStylePreview'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'

function App() {
  const { session, loading, profile } = useAuth()

  useEffect(() => {
    const root = document.documentElement
    const onScroll = () => {
      root.dataset.appScroll = window.scrollY > 24 ? '1' : '0'
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      delete root.dataset.appScroll
    }
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-app-fg-muted">
        <div className="flex items-center gap-2">
          <LoadingSpinner label="Loading workspace" className="border-app-border border-t-app-accent-bright" />
          Loading workspace...
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-transparent">
      {session && <Navbar />}
      <main
        className={`flex min-h-0 flex-1 flex-col ${
          session && profile
            ? 'pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))]'
            : 'pb-[env(safe-area-inset-bottom,0px)]'
        } ${
          session && profile
            ? 'pt-[calc(4.5rem+env(safe-area-inset-top,0px))]'
            : 'pt-[env(safe-area-inset-top,0px)]'
        }`}
      >
        <Routes>
        <Route
          path="/"
          element={
            <RequireApproved>
              <Home />
            </RequireApproved>
          }
        />
        <Route
          path="/resume-style"
          element={
            <RequireApproved>
              <ResumeStylePreview />
            </RequireApproved>
          }
        />
        <Route
          path="/calendar"
          element={
            <RequireAuth>
              <Calendar />
            </RequireAuth>
          }
        />
        <Route path="/resume-preview" element={<Navigate to="/resume-style" replace />} />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <Profile />
            </RequireAuth>
          }
        />
        <Route
          path="/change-password"
          element={
            <RequireAuth>
              <ChangePassword />
            </RequireAuth>
          }
        />
        <Route
          path="/resume-builder"
          element={
            <RequireApproved>
              <ResumeBuilder />
            </RequireApproved>
          }
        />
        <Route
          path="/applied-history"
          element={
            <RequireApproved>
              <AppliedJobHistory />
            </RequireApproved>
          }
        />
        <Route
          path="/applied-history/:id"
          element={
            <RequireApproved>
              <AppliedJobDetail />
            </RequireApproved>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <Admin />
            </RequireAdmin>
          }
        />
        <Route
          path="/pending"
          element={
            <RequireAuth>
              <PendingApproval />
            </RequireAuth>
          }
        />
        <Route
          path="/signin"
          element={
            <PublicOnly>
              <SignIn />
            </PublicOnly>
          }
        />
        <Route
          path="/signup"
          element={
            <PublicOnly>
              <SignUp />
            </PublicOnly>
          }
        />
        <Route path="*" element={<Navigate to={session ? '/' : '/signin'} replace />} />
        </Routes>
      </main>
      {session && profile && <Footer />}
    </div>
  )
}

export default App
