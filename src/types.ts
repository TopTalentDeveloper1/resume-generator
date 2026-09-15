export type UserRole = 'user' | 'admin'

export type WorkMode = 'remote' | 'hybrid' | 'onsite'

export type ApplicationStatus =
  | 'applied'
  | 'screening'
  | 'intro_call'
  | 'take_home'
  | 'assessment'
  | 'technical'
  | 'behavioral'
  | 'final_round'
  | 'offer'
  | 'rejected'
  | 'failed'
  | 'withdrawn'

export type Profile = {
  id: string
  first_name: string | null
  middle_name?: string | null
  last_name: string | null
  email: string
  role_title?: string | null
  location?: string | null
  zip_code?: string | null
  linkedin_url?: string | null
  phone_number?: string | null
  approved_status: boolean
  role: UserRole
}

export type Company = {
  id?: string
  profile_id: string
  company_name: string
  start_date?: string | null
  end_date?: string | null
  is_current?: boolean | null
  title?: string | null
  work_mode: WorkMode
  location?: string | null
}

export type Education = {
  id?: string
  profile_id: string
  school_name: string
  degree?: string | null
  field_of_study?: string | null
  start_date?: string | null
  end_date?: string | null
  is_current?: boolean | null
  location?: string | null
}

/** Shape of `applied_jobs.resume_snapshot` when saved from Resume builder. */
export type AppliedJobResumeSnapshot = {
  summary: string
  skills: string[]
  skillDisplayLines?: string[]
  /** Job-description technologies that were not supported by candidate evidence and were excluded from the resume. */
  skillGaps?: string[]
  workHistory: Array<{
    id: string
    company: string
    title: string
    start: string
    end: string
    workMode?: 'remote' | 'hybrid' | 'onsite' | null
    location: string
    bullets: string[]
  }>
  education: Array<{
    id: string
    school: string
    degree: string
    field: string
    start: string
    end: string
    location: string
  }>
  coverLetter: string
}

export type AppliedJob = {
  id: string
  profile_id: string
  folder_name: string
  status: ApplicationStatus
  company_name?: string | null
  job_title?: string | null
  job_description: string
  skills?: string[] | null
  /** Populated for saves from Resume builder; use for history / detail views. */
  resume_snapshot?: AppliedJobResumeSnapshot | null
  interview_meeting_link?: string | null
  interviewer_name?: string | null
  interviewer_country?: string | null
  interviewer_linkedin_url?: string | null
  interview_notes?: string | null
  created_at?: string | null
}
