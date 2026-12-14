export interface UserProfile {
  id: string
  email: string
  full_name: string | null
  bio: string | null
  education: string | null
  avatar_url: string | null
  role: 'student' | 'employer' | 'admin'
  portfolio_url: string | null
  portfolio_name: string | null
  portfolio_type: string | null
  portfolio_text: string | null
  course: string | null
  year_level: string | null
  experience: string | null
  availability: string | null
  contact_number: string | null
  contact_email: string | null
}

export interface Skill {
  id: string
  name: string
  category: string
}

export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected'

export interface UserSkill {
  id: string
  user_id: string
  skill_id: string
  proficiency: number
  created_at: string
  verified?: boolean
  verification_method?: string | null
  verification_note?: string | null
  verified_at?: string | null
  verification_status?: VerificationStatus
  verification_feedback?: string | null
  skills?: Skill
}

export interface Job {
  id: string
  employer_id: string | null
  title: string
  company: string
  location: string
  workplace_municipality?: 'Tandag' | 'Tago' | 'Tandag City' | null
  workplace_address?: string | null
  workplace_latitude?: number | null
  workplace_longitude?: number | null
  location_verified?: boolean
  min_match_rate?: number
  positions?: number
  type: string
  description: string | null
  salary: string | null
  created_at: string
}

export interface JobSkill {
  id: string
  job_id: string
  skill_id: string
  weight: number
  skills?: Skill
}

export interface JobWithSkills extends Job {
  job_skills: (JobSkill & { skills: Skill })[]
}

export interface Application {
  id: string
  user_id: string
  job_id: string
  status: 'Pending' | 'Reviewed' | 'Accepted' | 'Rejected' | 'Offered' | 'Resigned'
  applied_at: string
}

export interface MatchedJob extends JobWithSkills {
  matchScore: number
  matchedSkills: { name: string; userLevel: number; requiredWeight: number }[]
  missingSkills: { name: string; requiredWeight: number }[]
  userSkills?: UserSkill[] // <-- Added this
}