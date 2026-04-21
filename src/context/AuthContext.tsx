import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { AuthContext, type SignUpPayload, type SignUpResult } from './auth-context'
import { supabase } from '../lib/supabaseClient'
import * as db from '../lib/supabase/repositories'
import type { Company, Education, Profile } from '../types'

function authRedirectUrl() {
  if (typeof window === 'undefined') return undefined
  const fromEnv = import.meta.env.VITE_SITE_URL as string | undefined
  if (fromEnv?.trim()) return fromEnv.replace(/\/$/, '')
  return window.location.origin
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])
  const [educations, setEducations] = useState<Education[]>([])
  const [loading, setLoading] = useState(true)
  const lastUserIdRef = useRef<string | null>(null)

  const loadProfile = useCallback(async (user?: User | null, force = false) => {
    const userId = user?.id
    if (!force && userId && lastUserIdRef.current === userId) return
    if (!userId) {
      setProfile(null)
      setCompanies([])
      setEducations([])
      lastUserIdRef.current = null
      return
    }

    lastUserIdRef.current = userId

    const { data: profileData, error: profileError } = await db.fetchProfileByUserId(supabase, userId)

    if (profileError) {
      console.error(profileError)
    }

    if (!profileData) {
      const metadataRole = (user?.user_metadata?.role as string | undefined) ??
        (user?.app_metadata?.role as string | undefined)
      const nextRole = metadataRole === 'admin' ? 'admin' : 'user'
      const { data: insertedProfile, error: insertError } = await db.insertProfile(supabase, {
        id: userId,
        email: user?.email ?? '',
        first_name: null,
        middle_name: null,
        last_name: null,
        role_title: null,
        location: null,
        linkedin_url: null,
        phone_number: null,
        approved_status: nextRole === 'admin',
        role: nextRole,
      })

      if (insertError || !insertedProfile) {
        console.error(insertError)
        setProfile(null)
        setCompanies([])
        setEducations([])
        return
      }

      setProfile(db.mapProfileRowToApp(insertedProfile))
    } else {
      setProfile(db.mapProfileRowToApp(profileData))
    }

    const { data: companyData } = await db.fetchCompaniesForProfile(supabase, userId)
    setCompanies(db.mapCompaniesToApp(companyData))

    const { data: educationData } = await db.fetchEducationsForProfile(supabase, userId)
    setEducations(db.mapEducationsToApp(educationData))
  }, [])

  const refreshProfile = useCallback(async () => {
    await loadProfile(session?.user, true)
  }, [loadProfile, session?.user])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null)
      loadProfile(data.session?.user)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      loadProfile(newSession?.user)
    })

    return () => subscription.unsubscribe()
  }, [loadProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      const code = 'code' in error ? String((error as { code?: string }).code ?? '') : ''
      const msg = error.message ?? ''
      if (
        code === 'email_not_confirmed' ||
        /email not confirmed|confirm your email|not verified|email_address_not_confirmed/i.test(
          msg,
        )
      ) {
        return 'Please confirm your email using the link we sent you, then sign in. You can resend the email from the sign-up page.'
      }
      return msg
    }
    return null
  }, [])

  const resendSignupConfirmation = useCallback(async (email: string) => {
    const redirectTo = authRedirectUrl()
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: redirectTo ? { emailRedirectTo: `${redirectTo}/` } : undefined,
    })
    if (error) {
      const isRateLimited =
        error.status === 429 ||
        /rate limit|too many requests|429/i.test(error.message ?? '')
      if (isRateLimited) {
        return 'Too many requests. Please wait before resending.'
      }
      return error.message ?? 'Could not resend email.'
    }
    return null
  }, [])

  const signUp = useCallback(async (payload: SignUpPayload): Promise<SignUpResult> => {
    const redirectTo = authRedirectUrl()
    const { data, error } = await supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        emailRedirectTo: redirectTo ? `${redirectTo}/` : undefined,
        data: {
          first_name: payload.firstName,
          middle_name: payload.middleName ?? undefined,
          last_name: payload.lastName,
          role_title: payload.roleTitle,
          location: payload.location,
          linkedin_url: payload.linkedinUrl ?? undefined,
          phone_number: payload.phoneNumber ?? undefined,
        },
      },
    })

    if (error) {
      const isRateLimited =
        error.status === 429 ||
        /rate limit|too many requests|429/i.test(error.message ?? '')
      if (isRateLimited) {
        return {
          ok: false,
          message:
            'Too many sign-up attempts from this network. Please wait several minutes and try again.',
        }
      }
      return { ok: false, message: error.message ?? 'Unable to sign up.' }
    }

    if (!data.user) {
      return { ok: false, message: 'Unable to sign up.' }
    }

    const needsEmailConfirmation = data.session == null
    return { ok: true, needsEmailConfirmation, email: payload.email.trim() }
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const email = session?.user?.email
      if (!email) return 'Missing active session.'

      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      })

      if (reauthError) {
        return 'Current password is incorrect.'
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) return error.message
      return null
    },
    [session?.user?.email],
  )

  const updateProfile = useCallback(
    async (payload: Partial<Profile>, opts?: { skipRefresh?: boolean }) => {
      if (!session?.user?.id) return 'Missing active session.'

      const { error } = await db.updateProfileFields(supabase, session.user.id, payload)

      if (error) return error.message

      if (!opts?.skipRefresh) {
        await refreshProfile()
      }
      return null
    },
    [refreshProfile, session],
  )

  const updateCompanies = useCallback(
    async (payload: Array<Omit<Company, 'profile_id'>>, opts?: { skipRefresh?: boolean }) => {
      if (!session?.user?.id) return 'Missing active session.'
      const userId = session.user.id
      const createCompanyId = () => {
        if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
          return crypto.randomUUID()
        }
        return `${Date.now()}-${Math.random().toString(16).slice(2)}`
      }
      const toDateValue = (value?: string | null) => {
        if (!value) return null
        if (/^\d{4}-\d{2}$/.test(value)) return `${value}-01`
        return value
      }
      const normalized = payload.map((company) => {
        const normalizedCompany = {
          ...company,
          id: company.id ?? createCompanyId(),
          profile_id: userId,
          start_date: toDateValue(company.start_date),
          end_date: company.is_current ? null : toDateValue(company.end_date),
          is_current: company.is_current ?? false,
        }

        return normalizedCompany
      })

      const { data: existingCompanies, error: existingError } = await db.fetchCompanyIdsForProfile(
        supabase,
        userId,
      )

      if (existingError) return existingError.message

      const incomingIds = new Set(
        normalized
          .map((company) => ('id' in company ? company.id : undefined))
          .filter((id): id is string => Boolean(id)),
      )
      const existingIds = (existingCompanies ?? [])
        .map((company) => company.id)
        .filter((id): id is string => Boolean(id))
      const removedIds = existingIds.filter((id) => !incomingIds.has(id))

      const { error: upsertError } = await db.upsertCompanies(supabase, normalized)

      if (upsertError) return upsertError.message

      if (removedIds.length > 0) {
        const { error: deleteError } = await db.deleteCompaniesByIds(supabase, removedIds)

        if (deleteError) return deleteError.message
      }

      if (!opts?.skipRefresh) {
        await refreshProfile()
      }
      return null
    },
    [refreshProfile, session],
  )

  const updateEducations = useCallback(
    async (payload: Array<Omit<Education, 'profile_id'>>, opts?: { skipRefresh?: boolean }) => {
      if (!session?.user?.id) return 'Missing active session.'
      const userId = session.user.id
      const createEducationId = () => {
        if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
          return crypto.randomUUID()
        }
        return `${Date.now()}-${Math.random().toString(16).slice(2)}`
      }
      const toDateValue = (value?: string | null) => {
        if (!value) return null
        if (/^\d{4}-\d{2}$/.test(value)) return `${value}-01`
        return value
      }

      const normalized = payload.map((education) => ({
        ...education,
        id: education.id ?? createEducationId(),
        profile_id: userId,
        start_date: toDateValue(education.start_date),
        end_date: education.is_current ? null : toDateValue(education.end_date),
        is_current: education.is_current ?? false,
      }))

      const { data: existingEducations, error: existingError } = await db.fetchEducationIdsForProfile(
        supabase,
        userId,
      )

      if (existingError) return existingError.message

      const incomingIds = new Set(
        normalized
          .map((education) => education.id)
          .filter((id): id is string => Boolean(id)),
      )
      const existingIds = (existingEducations ?? [])
        .map((education) => education.id)
        .filter((id): id is string => Boolean(id))
      const removedIds = existingIds.filter((id) => !incomingIds.has(id))

      const { error: upsertError } = await db.upsertEducations(supabase, normalized)

      if (upsertError) return upsertError.message

      if (removedIds.length > 0) {
        const { error: deleteError } = await db.deleteEducationsByIds(supabase, removedIds)

        if (deleteError) return deleteError.message
      }

      if (!opts?.skipRefresh) {
        await refreshProfile()
      }
      return null
    },
    [refreshProfile, session],
  )

  const value = useMemo(
    () => ({
      session,
      profile,
      companies,
      educations,
      loading,
      signIn,
      signUp,
      resendSignupConfirmation,
      signOut,
      changePassword,
      refreshProfile,
      updateProfile,
      updateCompanies,
      updateEducations,
    }),
    [
      session,
      profile,
      companies,
      educations,
      loading,
      signIn,
      signUp,
      resendSignupConfirmation,
      signOut,
      changePassword,
      refreshProfile,
      updateProfile,
      updateCompanies,
      updateEducations,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

