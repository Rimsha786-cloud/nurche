import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, BookOpen, CalendarDays, CheckCircle2, ChevronRight, Clock, Search } from 'lucide-react'
import { Alert, EmptyState, Spinner, UrgencyBadge } from '../../components/ui'
import { completeAssignment, fetchAssignments } from '../../lib/api'
import { errorMessage, formatDate, formatDateTime, formatMinutes } from '../../lib/format'
import { URGENCY_RANK, getUrgency } from '../../lib/training'
import type { ModuleAssignment } from '../../lib/types'

const MIN_NOTE_LENGTH = 10

type Tab = 'all' | 'todo' | 'completed'

const TAB_LABELS: Record<Tab, string> = {
  all: 'All modules',
  todo: 'To do',
  completed: 'Completed',
}

function dueLabel(dueDate: string | null): string {
  return dueDate ? `Due ${formatDate(dueDate)}` : 'No deadline'
}

export function TeacherModulesPage() {
  const [assignments, setAssignments] = useState<ModuleAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [tab, setTab] = useState<Tab>('all')

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [completing, setCompleting] = useState(false)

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

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const a of assignments) {
      if (a.module?.category) set.add(a.module.category)
    }
    return Array.from(set).sort()
  }, [assignments])

  const counts = useMemo(
    () => ({
      all: assignments.length,
      todo: assignments.filter((a) => a.status === 'pending').length,
      completed: assignments.filter((a) => a.status === 'completed').length,
    }),
    [assignments],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return assignments
      .filter((a) => {
        if (tab === 'todo' && a.status !== 'pending') return false
        if (tab === 'completed' && a.status !== 'completed') return false
        if (category !== 'all' && a.module?.category !== category) return false
        if (q) {
          const haystack = `${a.module?.title ?? ''} ${a.module?.description ?? ''} ${a.module?.category ?? ''}`.toLowerCase()
          if (!haystack.includes(q)) return false
        }
        return true
      })
      .sort((x, y) => {
        const rank =
          URGENCY_RANK[getUrgency(x.status, x.due_date)] - URGENCY_RANK[getUrgency(y.status, y.due_date)]
        if (rank !== 0) return rank
        return (x.due_date ?? '9999-12-31').localeCompare(y.due_date ?? '9999-12-31')
      })
  }, [assignments, query, category, tab])

  const selected = assignments.find((a) => a.id === selectedId) ?? null

  function openModule(a: ModuleAssignment) {
    setSelectedId(a.id)
    setNote('')
    setNoteError(null)
    setNotice(null)
  }

  async function handleComplete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    setNoteError(null)

    const trimmed = note.trim()
    if (trimmed.length < MIN_NOTE_LENGTH) {
      setNoteError(`Write at least ${MIN_NOTE_LENGTH} characters about what you learned.`)
      return
    }

    setCompleting(true)
    try {
      await completeAssignment(selected.id, trimmed)
      setNote('')
      setNotice(`"${selected.module?.title ?? 'Module'}" marked as complete.`)
      await load()
    } catch (err) {
      setNoteError(errorMessage(err))
    } finally {
      setCompleting(false)
    }
  }

  // Module detail view
  if (selected) {
    const m = selected.module
    const done = selected.status === 'completed'

    return (
      <>
        <button
          type="button"
          className="btn-ghost -ml-3 mb-4 text-blue-600 hover:bg-blue-50 hover:text-blue-700"
          onClick={() => setSelectedId(null)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to modules
        </button>

        {notice && (
          <div className="mb-4">
            <Alert tone="success">{notice}</Alert>
          </div>
        )}
        {pageError && (
          <div className="mb-4">
            <Alert>{pageError}</Alert>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="badge bg-blue-50 text-blue-700 ring-1 ring-blue-200">{m?.category ?? 'General'}</span>
          <span className="badge bg-slate-100 text-slate-600 ring-1 ring-slate-200">
            {selected.due_date ? formatDate(selected.due_date) : 'No deadline'}
          </span>
          <UrgencyBadge urgency={getUrgency(selected.status, selected.due_date)} />
        </div>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{m?.title ?? 'Untitled module'}</h1>
        {m?.description && <p className="mt-2 max-w-3xl text-base text-slate-600">{m.description}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-5 text-sm text-slate-500">
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {formatMinutes(m?.duration_minutes ?? 0)}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4" />
            {dueLabel(selected.due_date)}
          </span>
        </div>

        {/* Module content */}
        <div className="card mt-6 p-6 sm:p-8">
          <div className="whitespace-pre-wrap text-[15px] leading-7 text-slate-700">
            {m?.content?.trim() || 'No content has been added to this module yet.'}
          </div>
        </div>

        {/* Completion */}
        <div className="card mt-6 p-6">
          {done ? (
            <>
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
                <p className="font-semibold">Completed {formatDateTime(selected.completed_at)}</p>
              </div>
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your completion note</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{selected.completion_note}</p>
              </div>
            </>
          ) : (
            <form onSubmit={handleComplete} className="space-y-4">
              <div>
                <label className="label" htmlFor="completion-note">
                  Completion note
                </label>
                <textarea
                  id="completion-note"
                  className="input"
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Summarize what you learned and how you will apply it in your classroom."
                />
                <p className="mt-1 text-xs text-slate-500">
                  {note.trim().length} characters (minimum {MIN_NOTE_LENGTH})
                </p>
              </div>

              {noteError && <Alert>{noteError}</Alert>}

              <div className="flex justify-end">
                <button type="submit" className="btn-primary" disabled={completing}>
                  <CheckCircle2 className="h-4 w-4" />
                  {completing ? 'Saving...' : 'Mark as complete'}
                </button>
              </div>
            </form>
          )}
        </div>
      </>
    )
  }

  // Module list view
  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">Learning library</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">My modules</h1>
          <p className="mt-1 text-sm text-slate-500">Your assigned learning, organized around what matters next.</p>
        </div>
        <p className="text-sm text-slate-500">{visible.length} visible</p>
      </div>

      {notice && (
        <div className="mb-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}
      {pageError && (
        <div className="mb-4">
          <Alert>{pageError}</Alert>
        </div>
      )}

      <div className="card mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Search modules, topics, or categories..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search modules"
            />
          </div>
          <select
            className="input sm:w-56"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {(Object.keys(TAB_LABELS) as Tab[]).map((key) => {
            const active = tab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {TAB_LABELS[key]}
                <span
                  className={`rounded-md px-1.5 text-xs ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {counts[key]}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {loading ? (
        <Spinner label="Loading modules..." />
      ) : assignments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="No modules assigned yet"
            text="When your administrator assigns training, it will appear here."
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState icon={Search} title="No modules match" text="Try a different search, category, or tab." />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => openModule(a)}
              className="card flex flex-col p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="badge bg-blue-50 text-blue-700 ring-1 ring-blue-200">
                  {a.module?.category ?? 'General'}
                </span>
                <UrgencyBadge urgency={getUrgency(a.status, a.due_date)} />
              </div>

              <h2 className="mt-4 text-base font-semibold text-slate-900">{a.module?.title ?? 'Untitled module'}</h2>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                {a.module?.description || 'No description'}
              </p>

              <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  {formatMinutes(a.module?.duration_minutes ?? 0)}
                </span>
                <span className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4" />
                    {formatDate(a.due_date)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </>
  )
}