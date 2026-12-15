import { supabase } from './supabase'

export async function checkSetup() {
  const { data, error } = await supabase.functions.invoke('manage-users', {
    body: { action: 'check-setup' },
  })
  if (error) throw error
  return data
}

export async function createUser(payload: {
  email: string
  password: string
  fullName: string
  role: 'admin' | 'teacher'
  subject?: string
}) {
  const { data, error } = await supabase.functions.invoke('manage-users', {
    body: { action: 'create', ...payload },
  })
  if (error) throw error
  return data
}

export async function updateUser(payload: {
  userId: string
  fullName?: string
  subject?: string
  password?: string
  active?: boolean
}) {
  const { data, error } = await supabase.functions.invoke('manage-users', {
    body: { action: 'update', ...payload },
  })
  if (error) throw error
  return data
}

export async function deleteUser(userId: string) {
  const { data, error } = await supabase.functions.invoke('manage-users', {
    body: { action: 'delete', userId },
  })
  if (error) throw error
  return data
}