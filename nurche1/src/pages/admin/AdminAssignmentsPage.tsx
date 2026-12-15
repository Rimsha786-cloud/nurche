import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ClipboardList, Plus, Search, Trash2 } from 'lucide-react'
import { Alert, EmptyState, PageHeader, ProgressBar, Spinner, UrgencyBadge } from '../../components/ui'
import { Modal } from '../../components/Modal'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import {
  createAssignments,
  deleteAssignment,
  fetchAssignments,
  fetchModules,
  fetchTeachers,
  updateAssignmentDueDate,
} from '../../lib/api'
import { errorMessage, formatDate, formatDateTime } from '../../lib/format'
import { getUrgency } from '../../lib/training'
import type { ModuleAssignment, Profile, TrainingModule } from '../../lib/types'

type StatusFilter = 'all' | 'pending' | 'due-soon' | 'overdue' | 'completed'

const FILTER_LABELS: Record<StatusFilter, string> = {
  all: 'All assignments',
  pending: 'Pending',
  'due-soon': 'Due soon',
  overdue: 'Overdue',
  completed: 'Completed',
}

export function AdminAssignmentsPage() {
  const [assignments, setAssignments] = useState<ModuleAssignment[]>([])
  const [modules, setModules] = useState<TrainingModule[]>([])
  const [teachers, setTeachers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const [assignOpen, setAssignOpen] = useState(false)
  const [moduleId, setModuleId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [assignError, setAssignError] = useState<string | null>(null)
  const [assigning, setAssigning] = useState(false)

  const [deleting, setDeleting] = useState<ModuleAssignment | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [dueBusyId, setDueBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [assignmentRows, moduleRows, teacherRows] = await Promise.all([
        fetchAssignments(),
        fetchModules(),
        fetchTeachers(),
      ])
      setAssignments((assignmentRows ?? []) as ModuleAssignment[])
      setModules((moduleRows ?? []) as TrainingModule[])
      setTeachers((teacherRows ?? []) as Profile[])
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
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
    return { total, completed, percent }
  }, [assignments])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return assignments.filter((a) => {
      if (q) {
        const haystack = `${a.module?.title ?? ''} ${a.teacher?.full_name ?? ''} ${a.teacher?.email ?? ''}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      if (statusFilter === 'all') return true
      if (statusFilter === 'completed') return a.status === 'completed'
      if (statusFilter === 'pending') return a.status === 'pending'
      return getUrgency(a.status, a.due_date) === statusFilter
    })
  }, [assignments, query, statusFilter])

  // Teachers who already have the selected module, so they can't be assigned twice.
  const alreadyAssigned = useMemo(() => {
    const set = new Set<string>()
    for (const a of assignments) {
      if (a.module_id === moduleId) set.add(a.teacher_id)
    }
    return set
  }, [assignments, moduleId])

  function openAssign() {
    setModuleId('')
    setDueDate('')
    setSelected(new Set())
    setAssignError(null)
    setAssignOpen(true)
  }

  function toggleTeacher(id: string) {
    if (alreadyAssigned.has(id)) return
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAssignError(null)

    if (!moduleId) {
      setAssignError('Choose a module to assign.')
      return
    }
    if (selected.size === 0) {
      setAssignError('Select at least one teacher.')
      return
    }

    const rows = Array.from(selected).map((teacherId) => ({
      module_id: moduleId,
      teacher_id: teacherId,
      due_date: dueDate || null,
    }))

    setAssigning(true)
    try {
      await createAssignments(rows)
      const moduleTitle = modules.find((m) => m.id === moduleId)?.title ?? 'module'
      setAssignOpen(false)
      setNotice(
        `Assigned "${moduleTitle}" to ${rows.length} ${rows.length === 1 ? 'teacher' : 'teachers'}.`,
      )
      await load()
    } catch (err) {
      setAssignError(errorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  async function handleDueChange(assignment: ModuleAssignment, value: string) {
    setNotice(null)
    setPageError(null)
    setDueBusyId(assignment.id)
    try {
      await updateAssignmentDueDate(assignment.id, value || null)
      await load()
    } catch (err) {
      setPageError(errorMessage(err))
    } finally {
      setDueBusyId(null)
    }
  }

  async function handleDelete() {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await deleteAssignment(deleting.id)
      setDeleting(null)
      setNotice('Assignment removed.')
      await load()
    } catch (err) {
      setDeleteError(errorMessage(err))
    } finally {
      setDeleteBusy(false)
    }
  }

  function deleteMessage(a: ModuleAssignment) {
    const moduleTitle = a.module?.title ?? 'this module'
    const teacherName = a.teacher?.full_name ?? 'this teacher'
    if (a.status === 'completed') {
      return `Remove "${moduleTitle}" from ${teacherName}? The completion note will be deleted too.`
    }
    return `Remove "${moduleTitle}" from ${teacherName}? This cannot be undone.`
  }

  return (
    <>
      <PageHeader
        title="Assignments"
        description="Assign training modules to teachers and track completion."
        actions={
          <button type="button" className="btn-primary" onClick={openAssign}>
            <Plus className="h-4 w-4" />
            Assign module
          </button>
        }
      />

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

      <div className="card mb-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-800">Overall completion</p>
          <p className="text-sm text-slate-500">
            {summary.completed} of {summary.total} completed ·{' '}
            <span className="font-semibold text-slate-800">{summary.percent}%</span>
          </p>
        </div>
        <div className="mt-3">
          <ProgressBar
            value={summary.percent}
            tone={summary.total > 0 && summary.percent === 100 ? 'emerald' : 'blue'}
          />
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Search modules or teachers..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search assignments"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="assignment-filter" className="text-sm text-slate-500">
              Show
            </label>
            <select
              id="assignment-filter"
              className="input w-44"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            >
              {(Object.keys(FILTER_LABELS) as StatusFilter[]).map((key) => (
                <option key={key} value={key}>
                  {FILTER_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading && assignments.length === 0 ? (
        <Spinner label="Loading assignments..." />
      ) : assignments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ClipboardList}
            title="No assignments yet"
            text="Use Assign module to give training to one or more teachers."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="No matching assignments"
            text="Try a different search or filter."
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Module</th>
                  <th className="px-4 py-3 font-semibold">Teacher</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Note</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 align-top">
                      <p className="font-medium text-slate-900">
                        {a.module?.title ?? 'Untitled module'}
                      </p>
                      <p className="text-xs text-slate-500">{a.module?.category ?? ''}</p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-medium text-slate-900">
                        {a.teacher?.full_name ?? 'Unknown teacher'}
                      </p>
                      <p className="text-xs text-slate-500">{a.teacher?.email}</p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="text-slate-700">{formatDate(a.due_date)}</p>
                      <input
                        type="date"
                        className="input mt-1 w-36 px-2 py-1 text-xs"
                        value={a.due_date ?? ''}
                        disabled={dueBusyId === a.id}
                        onChange={(e) => handleDueChange(a, e.target.value)}
                        aria-label={`Due date for ${a.module?.title ?? 'module'} assigned to ${
                          a.teacher?.full_name ?? 'teacher'
                        }`}
                      />
                    </td>
                    <td className="px-4 py-3 align-top">
                      <UrgencyBadge urgency={getUrgency(a.status, a.due_date)} />
                      {a.status === 'completed' && a.completed_at && (
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDateTime(a.completed_at)}
                        </p>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top">
                      {a.completion_note ? (
                        <p
                          className="line-clamp-2 text-xs text-slate-600"
                          title={a.completion_note}
                        >
                          {a.completion_note}
                        </p>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <button
                        type="button"
                        className="btn-icon"
                        aria-label="Remove assignment"
                        onClick={() => {
                          setDeleteError(null)
                          setDeleting(a)
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            Showing {filtered.length} of {assignments.length} assignments
          </div>
        </div>
      )}

      {/* Assign module */}
      <Modal
        open={assignOpen}
        title="Assign module"
        onClose={assigning ? () => {} : () => setAssignOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setAssignOpen(false)}
              disabled={assigning}
            >
              Cancel
            </button>
            <button type="submit" form="assign-form" className="btn-primary" disabled={assigning}>
              {assigning ? 'Assigning...' : 'Assign'}
            </button>
          </>
        }
      >
        <form id="assign-form" onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="label" htmlFor="assign-module">
              Module
            </label>
            <select
              id="assign-module"
              className="input"
              value={moduleId}
              onChange={(e) => {
                setModuleId(e.target.value)
                setSelected(new Set())
              }}
              required
            >
              <option value="">Select a module</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="assign-due">
              Due date (optional)
            </label>
            <input
              id="assign-due"
              type="date"
              className="input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <fieldset>
            <legend className="label">Teachers</legend>
            {teachers.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                No active teachers. Add a teacher on the Teachers page first.
              </p>
            ) : (
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {teachers.map((t) => {
                  const isAssigned = alreadyAssigned.has(t.id)
                  return (
                    <label
                      key={t.id}
                      className={`flex items-center gap-3 rounded-md px-2 py-2 text-sm ${
                        isAssigned
                          ? 'cursor-not-allowed text-slate-400'
                          : 'cursor-pointer text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        checked={isAssigned || selected.has(t.id)}
                        disabled={isAssigned}
                        onChange={() => toggleTeacher(t.id)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{t.full_name}</span>
                        <span className="block text-xs text-slate-500">
                          {t.email}
                          {t.subject ? ` · ${t.subject}` : ''}
                        </span>
                      </span>
                      {isAssigned && (
                        <span className="badge bg-slate-100 text-slate-500">Already assigned</span>
                      )}
                    </label>
                  )
                })}
              </div>
            )}
          </fieldset>

          {assignError && <Alert>{assignError}</Alert>}
        </form>
      </Modal>

      {/* Remove assignment */}
      <ConfirmDialog
        open={deleting !== null}
        title="Remove assignment?"
        message={deleting ? deleteMessage(deleting) : ''}
        confirmLabel="Remove assignment"
        busy={deleteBusy}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
