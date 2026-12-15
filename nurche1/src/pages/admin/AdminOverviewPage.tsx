import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  ClipboardList,
  GraduationCap,
  Plus,
  Users,
} from 'lucide-react'
import {
  Alert,
  Avatar,
  EmptyState,
  ProgressBar,
  Spinner,
  StatCard,
  UrgencyBadge,
} from '../../components/ui'
import { fetchAssignments, fetchModules, fetchTeachers } from '../../lib/api'
import { errorMessage, formatDate, formatDateTime } from '../../lib/format'
import { DUE_SOON_DAYS, getUrgency } from '../../lib/training'
import type { ModuleAssignment, Profile, TrainingModule } from '../../lib/types'

export function AdminOverviewPage({ onNavigate }: { onNavigate: (key: string) => void }) {
  const [modules, setModules] = useState<TrainingModule[]>([])
  const [teachers, setTeachers] = useState<Profile[]>([])
  const [assignments, setAssignments] = useState<ModuleAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [moduleRows, teacherRows, assignmentRows] = await Promise.all([
        fetchModules(),
        fetchTeachers(),
        fetchAssignments(),
      ])
      setModules((moduleRows ?? []) as TrainingModule[])
      setTeachers((teacherRows ?? []) as Profile[])
      setAssignments((assignmentRows ?? []) as ModuleAssignment[])
      setPageError(null)
    } catch (err) {
      setPageError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const summary = useMemo(() => {
    const total = assignments.length
    const completed = assignments.filter((a) => a.status === 'completed').length
    const open = total - completed
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
    const overdue = assignments.filter((a) => getUrgency(a.status, a.due_date) === 'overdue').length
    const dueSoon = assignments.filter((a) => getUrgency(a.status, a.due_date) === 'due-soon').length
    return { total, completed, open, percent, overdue, dueSoon }
  }, [assignments])

  // Overdue items first, then items due soon.
  const needsAttention = useMemo(() => {
    return assignments
      .map((a) => ({ assignment: a, urgency: getUrgency(a.status, a.due_date) }))
      .filter((x) => x.urgency === 'overdue' || x.urgency === 'due-soon')
      .sort((x, y) => {
        if (x.urgency === y.urgency) return 0
        return x.urgency === 'overdue' ? -1 : 1
      })
      .slice(0, 5)
  }, [assignments])

  const teacherProgress = useMemo(() => {
    return teachers.map((teacher) => {
      const mine = assignments.filter((a) => a.teacher_id === teacher.id)
      const done = mine.filter((a) => a.status === 'completed').length
      const percent = mine.length === 0 ? 0 : Math.round((done / mine.length) * 100)
      return { teacher, total: mine.length, done, percent }
    })
  }, [teachers, assignments])

  const recentCompletions = useMemo(() => {
    return assignments
      .filter((a) => a.status === 'completed' && a.completed_at)
      .sort((x, y) => (y.completed_at ?? '').localeCompare(x.completed_at ?? ''))
      .slice(0, 5)
  }, [assignments])

  return (
    <>
      {/* Hero */}
      <section className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 to-navy-950 p-6 text-white shadow-lift sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">Overview</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Training command center</h1>
        <p className="mt-2 max-w-2xl text-sm text-navy-200">
          Follow assignments, deadlines, and completions for every teacher in one place.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-navy-50"
            onClick={() => onNavigate('assignments')}
          >
            <Plus className="h-4 w-4" />
            Assign module
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
            onClick={() => onNavigate('teachers')}
          >
            <Users className="h-4 w-4" />
            Manage teachers
          </button>
        </div>
      </section>

      {pageError && (
        <div className="mb-6">
          <Alert>{pageError}</Alert>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading overview..." />
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Training modules" value={modules.length} icon={BookOpen} tone="blue" />
            <StatCard label="Active teachers" value={teachers.length} icon={Users} tone="slate" />
            <StatCard
              label="Open assignments"
              value={summary.open}
              hint={summary.overdue > 0 ? `${summary.overdue} overdue` : 'None overdue'}
              icon={ClipboardList}
              tone="amber"
            />
            <StatCard
              label="Completed"
              value={summary.completed}
              hint={`${summary.percent}% of all assignments`}
              icon={CheckCircle2}
              tone="emerald"
            />
          </div>

          {/* Health and attention */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="text-base font-semibold text-slate-900">Completion health</h2>
              <p className="mt-1 text-sm text-slate-500">
                Share of all assignments that teachers have completed.
              </p>
              <div className="mt-5 flex items-end justify-between">
                <p className="text-3xl font-bold text-slate-900">{summary.percent}%</p>
                <p className="text-sm text-slate-500">
                  {summary.completed} of {summary.total} completed
                </p>
              </div>
              <div className="mt-3">
                <ProgressBar
                  value={summary.percent}
                  tone={summary.total > 0 && summary.percent === 100 ? 'emerald' : 'blue'}
                />
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-red-50 p-3">
                  <p className="font-semibold text-red-700">{summary.overdue}</p>
                  <p className="text-xs text-red-600">Overdue</p>
                </div>
                <div className="rounded-lg bg-amber-50 p-3">
                  <p className="font-semibold text-amber-700">{summary.dueSoon}</p>
                  <p className="text-xs text-amber-600">Due within {DUE_SOON_DAYS} days</p>
                </div>
              </div>
            </div>

            <div className="card p-6">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                <h2 className="text-base font-semibold text-slate-900">Needs attention</h2>
              </div>
              <p className="mt-1 text-sm text-slate-500">Overdue and soon-due work, most urgent first.</p>

              <div className="mt-4">
                {needsAttention.length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    title="Nothing needs attention"
                    text="No assignments are overdue or due soon."
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {needsAttention.map(({ assignment: a, urgency }) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {a.module?.title ?? 'Untitled module'}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {a.teacher?.full_name ?? 'Unknown teacher'} · Due {formatDate(a.due_date)}
                          </p>
                        </div>
                        <UrgencyBadge urgency={urgency} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Teacher progress and recent completions */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h2 className="text-base font-semibold text-slate-900">Teacher progress</h2>
              <p className="mt-1 text-sm text-slate-500">Completion for each active teacher.</p>

              <div className="mt-4">
                {teacherProgress.length === 0 ? (
                  <EmptyState
                    icon={GraduationCap}
                    title="No active teachers"
                    text="Add teachers on the Teachers page to see their progress here."
                  />
                ) : (
                  <ul className="space-y-5">
                    {teacherProgress.map(({ teacher, total, done, percent }) => (
                      <li key={teacher.id} className="flex items-center gap-4">
                        <Avatar name={teacher.full_name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {teacher.full_name}
                            </p>
                            <p className="shrink-0 text-xs text-slate-500">
                              {done} of {total} · {percent}%
                            </p>
                          </div>
                          <div className="mt-2">
                            <ProgressBar
                              value={percent}
                              tone={total > 0 && percent === 100 ? 'emerald' : 'blue'}
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="card p-6">
              <h2 className="text-base font-semibold text-slate-900">Recent completions</h2>
              <p className="mt-1 text-sm text-slate-500">The five most recently completed modules.</p>

              <div className="mt-4">
                {recentCompletions.length === 0 ? (
                  <EmptyState
                    icon={Clock}
                    title="No completions yet"
                    text="Completed modules and teacher notes will appear here."
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recentCompletions.map((a) => (
                      <li key={a.id} className="py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {a.module?.title ?? 'Untitled module'}
                          </p>
                          <p className="text-xs text-slate-500">{formatDateTime(a.completed_at)}</p>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {a.teacher?.full_name ?? 'Unknown teacher'}
                        </p>
                        {a.completion_note && (
                          <p className="mt-1 line-clamp-2 text-xs text-slate-600">{a.completion_note}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}