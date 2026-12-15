import { supabase } from './supabase'
import type {
  AssignmentInput,
  ModuleAssignment,
  ModuleInput,
  Profile,
  TrainingModule,
} from './types'

export async function fetchModules(): Promise<TrainingModule[]> {
  const { data, error } = await supabase
    .from('training_modules')
    .select('*')
    .order('title', { ascending: true })
  if (error) throw error
  return (data ?? []) as TrainingModule[]
}

export async function saveModule(input: ModuleInput, id?: string): Promise<void> {
  if (id) {
    const { error } = await supabase.from('training_modules').update(input).eq('id', id)
    if (error) throw error
  } else {
    const { error } = await supabase.from('training_modules').insert(input)
    if (error) throw error
  }
}

export async function deleteModule(id: string): Promise<void> {
  const { error } = await supabase.from('training_modules').delete().eq('id', id)
  if (error) throw error
}

export async function fetchTeachers(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'teacher')
    .eq('active', true)
    .order('full_name', { ascending: true })
  if (error) throw error
  return (data ?? []) as Profile[]
}

export async function fetchAssignments(): Promise<ModuleAssignment[]> {
  const { data, error } = await supabase
    .from('module_assignments')
    .select(
      '*, module:training_modules(*), teacher:profiles!module_assignments_teacher_id_fkey(full_name, email, subject)',
    )
    .order('assigned_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ModuleAssignment[]
}

export async function createAssignments(rows: AssignmentInput[]): Promise<void> {
  const { error } = await supabase.from('module_assignments').insert(rows)
  if (error) throw error
}

export async function updateAssignmentDueDate(id: string, dueDate: string | null): Promise<void> {
  const { error } = await supabase
    .from('module_assignments')
    .update({ due_date: dueDate })
    .eq('id', id)
  if (error) throw error
}

export async function deleteAssignment(id: string): Promise<void> {
  const { error } = await supabase.from('module_assignments').delete().eq('id', id)
  if (error) throw error
}

export async function completeAssignment(id: string, note: string): Promise<void> {
  const { error } = await supabase
    .from('module_assignments')
    .update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      completion_note: note,
    })
    .eq('id', id)
    .eq('status', 'pending')
  if (error) throw error
}