import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../database.types'
import type { ApplicationStatus, Company, Education, Profile } from '../../types'

export type Supabase = SupabaseClient<Database>

const profileColumns =
  'id, first_name, middle_name, last_name, role_title, location, zip_code, email, linkedin_url, phone_number, approved_status, role' as const

const companyColumns =
  'id, profile_id, company_name, start_date, end_date, title, is_current, work_mode, location' as const

const educationColumns =
  'id, profile_id, school_name, degree, field_of_study, start_date, end_date, is_current, location' as const

export const appliedJobsWithProfileSelect =
  'id, profile_id, folder_name, status, company_name, job_title, job_description, skills, resume_snapshot, interview_meeting_link, interviewer_name, interviewer_country, interviewer_linkedin_url, interview_notes, created_at, profiles(first_name,last_name,email)' as const

export const dashboardAppliedJobsSelect =
  'id, profile_id, folder_name, status, company_name, job_title, created_at, profiles(first_name,last_name,email)' as const

export const calendarAppliedJobsSelect =
  'id, profile_id, company_name, job_title, folder_name, created_at, profiles(first_name,last_name,email)' as const

export async function fetchProfileByUserId(client: Supabase, userId: string) {
  return client.from('profiles').select(profileColumns).eq('id', userId).maybeSingle()
}

export async function insertProfile(
  client: Supabase,
  row: Database['public']['Tables']['profiles']['Insert'],
) {
  return client.from('profiles').insert(row).select(profileColumns).single()
}

export async function fetchCompaniesForProfile(client: Supabase, profileId: string) {
  return client
    .from('companies')
    .select(companyColumns)
    .eq('profile_id', profileId)
    .order('end_date', { ascending: false, nullsFirst: true })
}

export async function fetchEducationsForProfile(client: Supabase, profileId: string) {
  return client
    .from('educations')
    .select(educationColumns)
    .eq('profile_id', profileId)
    .order('start_date', { ascending: false })
}

export async function updateProfileFields(
  client: Supabase,
  userId: string,
  payload: Database['public']['Tables']['profiles']['Update'],
) {
  return client.from('profiles').update(payload).eq('id', userId)
}

export async function fetchCompanyIdsForProfile(client: Supabase, profileId: string) {
  return client.from('companies').select('id').eq('profile_id', profileId)
}

export async function upsertCompanies(client: Supabase, rows: Database['public']['Tables']['companies']['Insert'][]) {
  return client.from('companies').upsert(rows, { onConflict: 'id' })
}

export async function deleteCompaniesByIds(client: Supabase, ids: string[]) {
  return client.from('companies').delete().in('id', ids)
}

export async function fetchEducationIdsForProfile(client: Supabase, profileId: string) {
  return client.from('educations').select('id').eq('profile_id', profileId)
}

export async function upsertEducations(
  client: Supabase,
  rows: Database['public']['Tables']['educations']['Insert'][],
) {
  return client.from('educations').upsert(rows, { onConflict: 'id' })
}

export async function deleteEducationsByIds(client: Supabase, ids: string[]) {
  return client.from('educations').delete().in('id', ids)
}

const calendarEventColumns =
  'id, created_by, created_by_name, title, description, meeting_link, starts_at, ends_at, created_at' as const

export async function fetchCalendarEvents(
  client: Supabase,
  opts: { from: string; to: string },
) {
  return client
    .from('calendar_events')
    .select(calendarEventColumns)
    .gte('starts_at', opts.from)
    .lte('starts_at', opts.to)
    .order('starts_at', { ascending: true })
}

export async function fetchCalendarEventsForApplication(client: Supabase, applicationId: string) {
  const id = (applicationId ?? '').trim()
  if (!id) {
    return { data: [], error: null } as const
  }
  // Matches events created via our integration. Also supports legacy links that stored a path.
  const patternId = `%ApplicationId: ${id}%`
  const patternLegacy = `%Application: /applied-history/${id}%`
  return client
    .from('calendar_events')
    .select(calendarEventColumns)
    .or(`description.ilike.${patternId},description.ilike.${patternLegacy}`)
    .order('starts_at', { ascending: true })
}

export async function insertCalendarEvent(
  client: Supabase,
  row: Database['public']['Tables']['calendar_events']['Insert'],
) {
  return client.from('calendar_events').insert(row).select(calendarEventColumns).single()
}

export async function updateCalendarEvent(
  client: Supabase,
  id: string,
  row: Database['public']['Tables']['calendar_events']['Update'],
) {
  return client.from('calendar_events').update(row).eq('id', id).select(calendarEventColumns).single()
}

export async function deleteCalendarEvent(client: Supabase, id: string) {
  return client.from('calendar_events').delete().eq('id', id)
}

export async function fetchCalendarDirectory(client: Supabase) {
  return client.rpc('calendar_directory')
}

export async function fetchCalendarUserLabels(client: Supabase) {
  return client.from('calendar_user_labels').select('user_id,color,updated_at')
}

export async function upsertCalendarUserLabel(
  client: Supabase,
  row: Database['public']['Tables']['calendar_user_labels']['Insert'],
) {
  return client.from('calendar_user_labels').upsert(row, { onConflict: 'user_id' })
}

export async function listProfilesForAdmin(client: Supabase) {
  return client.from('profiles').select(profileColumns).order('email', { ascending: true })
}

export async function setProfileApproval(client: Supabase, profileId: string, approved: boolean) {
  return client.from('profiles').update({ approved_status: approved }).eq('id', profileId)
}

/** Deletes profiles by id; related companies, educations, and applied_jobs remove via ON DELETE CASCADE. */
export async function deleteProfilesByIds(client: Supabase, profileIds: string[]) {
  return client.from('profiles').delete().in('id', profileIds)
}

export async function insertAppliedJob(
  client: Supabase,
  row: Database['public']['Tables']['applied_jobs']['Insert'],
) {
  return client.from('applied_jobs').insert(row)
}

export async function fetchAppliedJobCompanyNameSuggestions(
  client: Supabase,
  opts: { profileId: string; limit?: number },
) {
  const limit = Math.max(1, Math.min(200, opts.limit ?? 60))
  return client
    .from('applied_jobs')
    .select('company_name, created_at')
    .eq('profile_id', opts.profileId)
    .not('company_name', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limit)
}

export async function fetchAppliedJobTitleSuggestionsForCompany(
  client: Supabase,
  opts: { profileId: string; companyName: string; limit?: number },
) {
  const limit = Math.max(1, Math.min(200, opts.limit ?? 80))
  const company = opts.companyName.trim()
  if (!company) {
    return { data: [], error: null } as const
  }
  return client
    .from('applied_jobs')
    .select('job_title, created_at')
    .eq('profile_id', opts.profileId)
    .eq('company_name', company)
    .not('job_title', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limit)
}

const sanitizeSearchForOrFilter = (value: string) =>
  value
    .trim()
    // PostgREST `or` uses commas as separators; strip chars that can break filter parsing.
    .replace(/[(),]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const MAX_PROFILE_IDS_IN_SEARCH = 150

export async function fetchAppliedJobsPage(
  client: Supabase,
  opts: {
    from: number
    to: number
    profileId: string | undefined
    isAdmin: boolean
    search: string
    /** When set, restrict to this `applied_jobs.status` enum value */
    statusFilter?: string | null
    /** Inclusive start date filter (YYYY-MM-DD) for `created_at` */
    createdFrom?: string | null
    /** Inclusive end date filter (YYYY-MM-DD) for `created_at` */
    createdTo?: string | null
  },
) {
  if (!opts.isAdmin && !opts.profileId) {
    return { data: [], error: null, count: 0 } as const
  }

  const term = sanitizeSearchForOrFilter(opts.search)

  let profileIdsMatchingSearch: string[] = []
  if (term) {
    const pattern = `%${term}%`
    const profileOrFilters = [
      `first_name.ilike.${pattern}`,
      `middle_name.ilike.${pattern}`,
      `last_name.ilike.${pattern}`,
      `email.ilike.${pattern}`,
      `role_title.ilike.${pattern}`,
      `location.ilike.${pattern}`,
      `linkedin_url.ilike.${pattern}`,
      `phone_number.ilike.${pattern}`,
    ].join(',')

    const { data: profileRows, error: profileError } = await client.from('profiles').select('id').or(profileOrFilters)

    if (profileError) {
      return { data: null, error: profileError, count: null } as const
    }

    profileIdsMatchingSearch = Array.from(
      new Set((profileRows ?? []).map((row) => row.id).filter((id): id is string => Boolean(id))),
    ).slice(0, MAX_PROFILE_IDS_IN_SEARCH)
  }

  let query = client
    .from('applied_jobs')
    .select(appliedJobsWithProfileSelect, { count: 'exact' })
    .order('created_at', { ascending: false })

  if (!opts.isAdmin) {
    query = query.eq('profile_id', opts.profileId ?? '')
  }

  const status = opts.statusFilter?.trim()
  if (status) {
    query = query.eq('status', status as ApplicationStatus)
  }

  const parseDateOnly = (value: string) => {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (!match) return null
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
    if (month < 1 || month > 12 || day < 1 || day > 31) return null
    return { year, month, day }
  }

  const createdFrom = opts.createdFrom?.trim()
  if (createdFrom) {
    const parsed = parseDateOnly(createdFrom)
    if (parsed) {
      // Use UTC midnight so results are stable across client timezones.
      query = query.gte(
        'created_at',
        `${String(parsed.year).padStart(4, '0')}-${String(parsed.month).padStart(2, '0')}-${String(parsed.day).padStart(2, '0')}T00:00:00.000Z`,
      )
    }
  }

  const createdTo = opts.createdTo?.trim()
  if (createdTo) {
    const parsed = parseDateOnly(createdTo)
    if (parsed) {
      // Inclusive end date by filtering to < next UTC midnight.
      const nextDay = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + 1, 0, 0, 0, 0))
      query = query.lt('created_at', nextDay.toISOString())
    }
  }

  if (term) {
    const pattern = `%${term}%`
    const filters = [
      `company_name.ilike.${pattern}`,
      `job_title.ilike.${pattern}`,
      `job_description.ilike.${pattern}`,
      `folder_name.ilike.${pattern}`,
    ]
    if (profileIdsMatchingSearch.length > 0) {
      filters.push(`profile_id.in.(${profileIdsMatchingSearch.join(',')})`)
    }
    query = query.or(filters.join(','))
  }

  const safeFrom = Number.isFinite(opts.from) ? Math.max(0, Math.floor(opts.from)) : 0
  const safeTo = Number.isFinite(opts.to) ? Math.max(safeFrom, Math.floor(opts.to)) : safeFrom
  query = query.range(safeFrom, safeTo)

  return query
}

export async function fetchDashboardAppliedJobs(
  client: Supabase,
  opts: {
    profileId: string | undefined
    isAdmin: boolean
    limit: number
    /** Inclusive start date filter (YYYY-MM-DD) for `created_at` */
    createdFrom?: string | null
    /** Inclusive end date filter (YYYY-MM-DD) for `created_at` */
    createdTo?: string | null
  },
) {
  const limit = Math.max(1, Math.min(500, opts.limit))
  let query = client
    .from('applied_jobs')
    .select(dashboardAppliedJobsSelect)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (!opts.isAdmin) {
    query = query.eq('profile_id', opts.profileId ?? '')
  }

  const createdFrom = opts.createdFrom?.trim()
  if (createdFrom) {
    query = query.gte('created_at', `${createdFrom}T00:00:00.000Z`)
  }

  const createdTo = opts.createdTo?.trim()
  if (createdTo) {
    const parsed = new Date(`${createdTo}T00:00:00.000Z`)
    if (!Number.isNaN(parsed.getTime())) {
      const nextDay = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate() + 1))
      query = query.lt('created_at', nextDay.toISOString())
    }
  }

  return query
}

export async function fetchAppliedJobsForCalendarLink(
  client: Supabase,
  opts: {
    profileId: string | undefined
    isAdmin: boolean
    search: string
    limit: number
  },
) {
  const limit = Math.max(1, Math.min(50, opts.limit))
  const term = sanitizeSearchForOrFilter(opts.search)

  let query = client
    .from('applied_jobs')
    .select(calendarAppliedJobsSelect)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (!opts.isAdmin) {
    query = query.eq('profile_id', opts.profileId ?? '')
  }

  if (term) {
    const pattern = `%${term}%`
    query = query.or(
      [
        `company_name.ilike.${pattern}`,
        `job_title.ilike.${pattern}`,
        `folder_name.ilike.${pattern}`,
      ].join(','),
    )
  }

  return query
}

export async function fetchAppliedJobDetail(
  client: Supabase,
  id: string,
  opts: { profileId: string | undefined; isAdmin: boolean },
) {
  let query = client
    .from('applied_jobs')
    .select(appliedJobsWithProfileSelect)
    .eq('id', id)

  if (!opts.isAdmin) {
    query = query.eq('profile_id', opts.profileId ?? '')
  }

  return query.single()
}

export async function updateAppliedJob(
  client: Supabase,
  id: string,
  patch: Database['public']['Tables']['applied_jobs']['Update'],
  opts: { profileId: string | undefined; isAdmin: boolean },
) {
  let query = client.from('applied_jobs').update(patch).eq('id', id)

  if (!opts.isAdmin) {
    query = query.eq('profile_id', opts.profileId ?? '')
  }

  return query.select(appliedJobsWithProfileSelect).single()
}

export async function deleteAppliedJob(
  client: Supabase,
  id: string,
  opts: { profileId: string | undefined; isAdmin: boolean },
) {
  let query = client.from('applied_jobs').delete().eq('id', id)

  if (!opts.isAdmin) {
    query = query.eq('profile_id', opts.profileId ?? '')
  }

  return query
}

export function mapCompaniesToApp(rows: Database['public']['Tables']['companies']['Row'][] | null): Company[] {
  return (rows ?? []).map((r) => ({
    id: r.id,
    profile_id: r.profile_id,
    company_name: r.company_name,
    start_date: r.start_date,
    end_date: r.end_date,
    is_current: r.is_current,
    title: r.title,
    work_mode: r.work_mode,
    location: r.location,
  }))
}

export function mapEducationsToApp(rows: Database['public']['Tables']['educations']['Row'][] | null): Education[] {
  return (rows ?? []).map((r) => ({
    id: r.id,
    profile_id: r.profile_id,
    school_name: r.school_name,
    degree: r.degree,
    field_of_study: r.field_of_study,
    start_date: r.start_date,
    end_date: r.end_date,
    is_current: r.is_current,
    location: r.location,
  }))
}

export function mapProfileRowToApp(row: Database['public']['Tables']['profiles']['Row']): Profile {
  return {
    id: row.id,
    first_name: row.first_name,
    middle_name: row.middle_name,
    last_name: row.last_name,
    email: row.email,
    role_title: row.role_title,
    location: row.location,
    zip_code: row.zip_code,
    linkedin_url: row.linkedin_url,
    phone_number: row.phone_number,
    approved_status: row.approved_status,
    role: row.role,
  }
}
