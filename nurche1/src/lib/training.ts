export const DUE_SOON_DAYS = 3

export type Urgency = 'completed' | 'overdue' | 'due-soon' | 'pending'

export const URGENCY_RANK: Record<Urgency, number> = {
  overdue: 0,
  'due-soon': 1,
  pending: 2,
  completed: 3,
}

export function getUrgency(status: string, dueDate: string | null | undefined, now: Date = new Date()): Urgency {
  if (status === 'completed') return 'completed'
  if (!dueDate) return 'pending'

  const due = new Date(dueDate)
  if (Number.isNaN(due.getTime())) return 'pending'

  const endOfDueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate(), 23, 59, 59)
  if (now > endOfDueDay) return 'overdue'

  const diffDays = (due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  if (diffDays <= DUE_SOON_DAYS) return 'due-soon'

  return 'pending'
}

export function sortByUrgency<T extends { dueDate: string | null; status: string }>(
  items: T[],
  now: Date = new Date(),
): T[] {
  return [...items].sort((a, b) => URGENCY_RANK[getUrgency(a.status, a.dueDate, now)] - URGENCY_RANK[getUrgency(b.status, b.dueDate, now)])
}