export type Role = 'admin' | 'teacher'
export type AssignmentStatus = 'pending' | 'completed'

export interface Profile {
  id: string
  email: string
  full_name: string
  role: Role
  subject: string | null
  active: boolean
  created_at: string
}

export interface TrainingModule {
  id: string
  title: string
  description: string
  content: string
  category: string
  duration_minutes: number
  created_at: string
}

export interface ModuleAssignment {
  id: string
  module_id: string
  teacher_id: string
  assigned_at: string
  due_date: string | null
  status: AssignmentStatus
  completed_at: string | null
  completion_note: string | null
  module?: TrainingModule | null
  teacher?: Pick<Profile, 'full_name' | 'email' | 'subject'> | null
}

export interface ModuleInput {
  title: string
  description: string
  content: string
  category: string
  duration_minutes: number
}

export interface AssignmentInput {
  module_id: string
  teacher_id: string
  due_date: string | null
}