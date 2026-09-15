import type { ApplicationStatus, UserRole, WorkMode } from '../types'

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          first_name: string | null
          middle_name: string | null
          last_name: string | null
          role_title: string | null
          location: string | null
          zip_code: string | null
          email: string
          linkedin_url: string | null
          phone_number: string | null
          approved_status: boolean
          role: UserRole
        }
        Insert: {
          id: string
          email: string
          first_name?: string | null
          middle_name?: string | null
          last_name?: string | null
          role_title?: string | null
          location?: string | null
          zip_code?: string | null
          linkedin_url?: string | null
          phone_number?: string | null
          approved_status?: boolean
          role?: UserRole
        }
        Update: {
          id?: string
          first_name?: string | null
          middle_name?: string | null
          last_name?: string | null
          role_title?: string | null
          location?: string | null
          zip_code?: string | null
          email?: string
          linkedin_url?: string | null
          phone_number?: string | null
          approved_status?: boolean
          role?: UserRole
        }
        Relationships: []
      }
      companies: {
        Row: {
          id: string
          profile_id: string
          company_name: string
          start_date: string | null
          end_date: string | null
          title: string | null
          is_current: boolean
          work_mode: WorkMode
          location: string | null
        }
        Insert: {
          id?: string
          profile_id: string
          company_name: string
          start_date?: string | null
          end_date?: string | null
          title?: string | null
          is_current?: boolean
          work_mode: WorkMode
          location?: string | null
        }
        Update: {
          id?: string
          profile_id?: string
          company_name?: string
          start_date?: string | null
          end_date?: string | null
          title?: string | null
          is_current?: boolean
          work_mode?: WorkMode
          location?: string | null
        }
        Relationships: []
      }
      educations: {
        Row: {
          id: string
          profile_id: string
          school_name: string
          degree: string | null
          field_of_study: string | null
          start_date: string | null
          end_date: string | null
          is_current: boolean
          location: string | null
        }
        Insert: {
          id?: string
          profile_id: string
          school_name: string
          degree?: string | null
          field_of_study?: string | null
          start_date?: string | null
          end_date?: string | null
          is_current?: boolean
          location?: string | null
        }
        Update: {
          id?: string
          profile_id?: string
          school_name?: string
          degree?: string | null
          field_of_study?: string | null
          start_date?: string | null
          end_date?: string | null
          is_current?: boolean
          location?: string | null
        }
        Relationships: []
      }
      applied_jobs: {
        Row: {
          id: string
          profile_id: string
          folder_name: string
          status: ApplicationStatus
          company_name: string | null
          job_title: string | null
          job_description: string
          skills: string[]
          resume_snapshot: Json | null
          interview_meeting_link: string | null
          interviewer_name: string | null
          interviewer_country: string | null
          interviewer_linkedin_url: string | null
          interview_notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          profile_id: string
          folder_name: string
          status?: ApplicationStatus
          company_name?: string | null
          job_title?: string | null
          job_description: string
          skills?: string[]
          resume_snapshot?: Json | null
          interview_meeting_link?: string | null
          interviewer_name?: string | null
          interviewer_country?: string | null
          interviewer_linkedin_url?: string | null
          interview_notes?: string | null
        }
        Update: {
          id?: string
          profile_id?: string
          folder_name?: string
          status?: ApplicationStatus
          company_name?: string | null
          job_title?: string | null
          job_description?: string
          skills?: string[]
          resume_snapshot?: Json | null
          interview_meeting_link?: string | null
          interviewer_name?: string | null
          interviewer_country?: string | null
          interviewer_linkedin_url?: string | null
          interview_notes?: string | null
          created_at?: string
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          id: string
          created_by: string
          created_by_name: string
          title: string
          description: string | null
          meeting_link: string | null
          starts_at: string
          ends_at: string
          created_at: string
        }
        Insert: {
          id?: string
          created_by: string
          created_by_name?: string
          title: string
          description?: string | null
          meeting_link?: string | null
          starts_at: string
          ends_at: string
          created_at?: string
        }
        Update: {
          id?: string
          created_by?: string
          created_by_name?: string
          title?: string
          description?: string | null
          meeting_link?: string | null
          starts_at?: string
          ends_at?: string
          created_at?: string
        }
        Relationships: []
      }
      calendar_user_labels: {
        Row: {
          user_id: string
          color: string
          updated_at: string
        }
        Insert: {
          user_id: string
          color: string
          updated_at?: string
        }
        Update: {
          user_id?: string
          color?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      calendar_directory: {
        Args: Record<string, never>
        Returns: Array<{
          id: string
          display_name: string
          email: string
        }>
      }
    }
    Enums: {
      user_role: UserRole
      work_mode: WorkMode
      application_status: ApplicationStatus
    }
    CompositeTypes: Record<string, never>
  }
}
