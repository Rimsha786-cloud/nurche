import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight, Clock, Flame, Sparkles, TrendingUp } from 'lucide-react'
import { Alert, EmptyState, ProgressBar, Spinner, StatCard, UrgencyBadge } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { fetchAssignments } from '../../lib/api'
import { errorMessage, formatDate, formatMinutes, initials } from '../../lib/format'
import { URGENCY_RANK, getUrgency } from '../../lib/training'
import type { ModuleAssignment } from '../../lib/types'

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function TeacherOverviewPage({ onNavigate }: { onNavigate: (key: string) => void }) {
  const { profile } = useAuth()
  const [assignments, setAssignments] = useState<ModuleAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const rows = await fetchAssignments()
      setAssignments((rows ?? []) as ModuleAssignment[])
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

  const stats = useMemo(() => {
    const total = assignments.length
    const completed = assignments.filter((a) => a.status === 'completed').length
    const remaining = total - completed
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
    const totalMinutes = assignments.reduce((sum, a) => sum + (a.module?.duration_minutes ?? 0), 0)
    const remainingMinutes = assignments
      .filter((a) => a.status !== 'completed')
      .reduce((sum, a) => sum + (a.module?.duration_minutes ?? 0), 0)
    const overdue = assignments.filter((a) => getUrgency(a.status, a.due_date) === 'overdue').length
    const dueSoon = assignments.filter((a) => getUrgency(a.status, a.due_date) === 'due-soon').length
    return { total, completed, remaining, percent, totalMinutes, remainingMinutes, overdue, dueSoon }
  }, [assignments])

  // Open work only, most urgent first, then earliest due date.
  const nextModules = useMemo(() => {
    return assignments
      .filter((a) => a.status !== 'completed')
      .map((a) => ({ assignment: a, urgency: getUrgency(a.status, a.due_date) }))
      .sort(
        (x, y) =>
          URGENCY_RANK[x.urgency] - URGENCY_RANK[y.urgency] ||
          (x.assignment.due_date ?? '9999-12-31').localeCompare(y.assignment.due_date ?? '9999-12-31'),
      )
      .slice(0, 5)
  }, [assignments])

  const firstName = profile?.full_name.split(' ')[0] || 'there'
  const fullName = profile?.full_name ?? ''

  let focusMessage = 'Your plan is on track. Pick the next module below and keep building your momentum.'
  if (stats.total === 0) {
    focusMessage = 'No modules have been assigned to you yet. Your administrator will add training here.'
  } else if (stats.remaining === 0) {
    focusMessage = 'Every assigned module is complete. Well done.'
  } else if (stats.overdue > 0) {
    focusMessage = `You have ${plural(stats.overdue, 'overdue module')}. Start with the earliest deadline.`
  } else if (stats.dueSoon > 0) {
    focusMessage = `${plural(stats.dueSoon, 'module')} due within the next few days. Work on those first.`
  }

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Learning workspace</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Overview</h1>
        </div>
        <p className={`flex items-center gap-2 text-sm ${pageError ? 'text-red-600' : 'text-slate-600'}`}>
          <span className={`h-2 w-2 rounded-full ${pageError ? 'bg-red-500' : 'bg-emerald-500'}`} />
          {pageError ? 'Sync problem' : 'Workspace synced'}
        </p>
      </div>

      {pageError && (
        <div className="mb-6">
          <Alert>{pageError}</Alert>
        </div>
      )}

      {/* Hero */}
      <section className="mb-6 overflow-hidden rounded-2xl bg-navy-900 p-6 text-white shadow-lift sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-semibold text-navy-900">
              {initials(fullName)}
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-navy-100">
                <Sparkles className="h-3.5 w-3.5" />
                Personal learning plan
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Good to see you, {firstName}.</h2>
              <p className="mt-2 text-sm text-blue-200">Small, consistent progress builds confident practice.</p>
            </div>
          </div>
          <button
            type="button"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-50"
            onClick={() => onNavigate('modules')}
          >
            <BookOpen className="h-4 w-4" />
            Browse my modules
          </button>
        </div>
      </section>

      {loading ? (
        <Spinner label="Loading your training..." />
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Assigned" value={stats.total} hint="Your learning queue" icon={BookOpen} tone="blue" />
            <StatCard
              label="Completed"
              value={stats.completed}
              hint={`${stats.percent}% of your plan`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="Remaining"
              value={stats.remaining}
              hint={stats.overdue > 0 ? `${stats.overdue} overdue` : 'You are on track'}
              icon={Clock}
              tone="amber"
            />
            <StatCard
              label="Learning time"
              value={formatMinutes(stats.totalMinutes)}
              hint="Total assigned time"
              icon={TrendingUp}
              tone="slate"
            />
          </div>

          {/* Momentum and smart focus */}
          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <div className="card p-6 lg:col-span-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Your momentum</h2>
                  <p className="mt-1 text-sm text-slate-500">Keep your learning streak moving.</p>
                </div>
                <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                  <Flame className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-6 flex items-end justify-between">
                <p className="text-5xl font-bold tracking-tight text-slate-900">{stats.percent}%</p>
                <p className="pb-1 text-sm text-slate-500">
                  {stats.completed} of {stats.total} completed
                </p>
              </div>
              <div className="mt-4">
                <ProgressBar
                  value={stats.percent}
                  tone={stats.total > 0 && stats.percent === 100 ? 'emerald' : 'blue'}
                />
              </div>

              <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Next milestone</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {stats.total === 0
                      ? 'Nothing assigned yet'
                      : stats.remaining === 0
                        ? 'All modules complete'
                        : `${plural(stats.remaining, 'module')} to go`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Time remaining</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {stats.remainingMinutes === 0 ? 'None' : `${formatMinutes(stats.remainingMinutes)} estimated`}
                  </p>
                </div>
              </div>
            </div>

            <div className="card flex flex-col p-6 lg:col-span-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                <h2 className="text-lg font-semibold text-slate-900">Smart focus</h2>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-600">{focusMessage}</p>
              <div className="mt-auto pt-6">
                <button
                  type="button"
                  className="btn-secondary w-full py-2.5"
                  onClick={() => onNavigate('modules')}
                  disabled={stats.total === 0}
                >
                  Continue learning
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Next best modules */}
          <div className="card mt-6 overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Your next best modules</h2>
                <p className="mt-1 text-sm text-slate-500">Prioritized by urgency and due date</p>
              </div>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700"
                onClick={() => onNavigate('modules')}
              >
                View all
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {nextModules.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title={stats.total === 0 ? 'No modules yet' : 'All caught up'}
                text={
                  stats.total === 0
                    ? 'Assigned modules will appear here.'
                    : 'You have no open modules right now.'
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {nextModules.map(({ assignment: a, urgency }) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-slate-50"
                      onClick={() => onNavigate('modules')}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {a.module?.title ?? 'Untitled module'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {a.module?.category ?? 'General'} · {formatMinutes(a.module?.duration_minutes ?? 0)} ·{' '}
                          {formatDate(a.due_date)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <UrgencyBadge urgency={urgency} />
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </>
  )
}