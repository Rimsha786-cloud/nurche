import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ClipboardList, GraduationCap, KeyRound, Mail, UserCheck, UserPlus, UserX } from 'lucide-react'
import { Alert, Avatar, EmptyState, PageHeader, ProgressBar, Spinner, UrgencyBadge } from '../../components/ui'
import { Modal } from '../../components/Modal'
import { supabase } from '../../lib/supabase'
import { fetchAssignments } from '../../lib/api'
import { createUser, updateUser } from '../../lib/usersApi'
import { errorMessage, formatDate, formatDateTime } from '../../lib/format'
import { getUrgency } from '../../lib/training'
import type { ModuleAssignment, Profile } from '../../lib/types'

const MIN_PASSWORD = 8

const emptyAddForm = { fullName: '', subject: '', email: '', password: '' }

export function AdminTeachersPage() {
  const [teachers, setTeachers] = useState<Profile[]>([])
  const [assignments, setAssignments] = useState<ModuleAssignment[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState(emptyAddForm)
  const [addError, setAddError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const [resetTarget, setResetTarget] = useState<Profile | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)

  const [progressTarget, setProgressTarget] = useState<Profile | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [{ data: profileRows, error: profileError }, assignmentRows] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'teacher').order('full_name', { ascending: true }),
        fetchAssignments(),
      ])
      if (profileError) throw profileError
      setTeachers((profileRows ?? []) as Profile[])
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

  // Count total and completed assignments for each teacher.
  const statsByTeacher = useMemo(() => {
    const map = new Map<string, { total: number; completed: number }>()
    for (const a of assignments) {
      const s = map.get(a.teacher_id) ?? { total: 0, completed: 0 }
      s.total += 1
      if (a.status === 'completed') s.completed += 1
      map.set(a.teacher_id, s)
    }
    return map
  }, [assignments])

  const progressRows = progressTarget
    ? assignments.filter((a) => a.teacher_id === progressTarget.id)
    : []

  async function toggleActive(teacher: Profile) {
    setBusyId(teacher.id)
    setPageError(null)
    setNotice(null)
    try {
      await updateUser({ userId: teacher.id, active: !teacher.active })
      setNotice(
        teacher.active
          ? `${teacher.full_name} has been deactivated and can no longer sign in.`
          : `${teacher.full_name} has been reactivated and can sign in again.`,
      )
      await load()
    } catch (err) {
      setPageError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAddError(null)

    const fullName = addForm.fullName.trim()
    const email = addForm.email.trim()

    if (fullName.length < 2) {
      setAddError('Enter the teacher full name.')
      return
    }
    if (!email.includes('@')) {
      setAddError('Enter a valid email address for the login.')
      return
    }
    if (addForm.password.length < MIN_PASSWORD) {
      setAddError(`Password must be at least ${MIN_PASSWORD} characters.`)
      return
    }

    setAdding(true)
    try {
      await createUser({
        email,
        password: addForm.password,
        fullName,
        role: 'teacher',
        subject: addForm.subject.trim() || undefined,
      })
      setAddOpen(false)
      setAddForm(emptyAddForm)
      setNotice(`Teacher account created for ${fullName}.`)
      await load()
    } catch (err) {
      setAddError(errorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!resetTarget) return
    setResetError(null)

    if (newPassword.length < MIN_PASSWORD) {
      setResetError(`Password must be at least ${MIN_PASSWORD} characters.`)
      return
    }

    setResetting(true)
    try {
      await updateUser({ userId: resetTarget.id, password: newPassword })
      setNotice(`Password updated for ${resetTarget.full_name}. Share it with them privately.`)
      setResetTarget(null)
      setNewPassword('')
    } catch (err) {
      setResetError(errorMessage(err))
    } finally {
      setResetting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Teachers"
        description="Create accounts, reset passwords, and review each teacher's progress."
        actions={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setAddError(null)
              setAddOpen(true)
            }}
          >
            <UserPlus className="h-4 w-4" />
            Add teacher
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

      {loading ? (
        <Spinner label="Loading teachers..." />
      ) : teachers.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={GraduationCap}
            title="No teachers yet"
            text="Add a teacher account so they can sign in and see their assigned training."
          />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {teachers.map((t) => {
            const stats = statsByTeacher.get(t.id) ?? { total: 0, completed: 0 }
            const percent = stats.total === 0 ? 0 : Math.round((stats.completed / stats.total) * 100)
            const busy = busyId === t.id
            const activeBadge = t.active
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'

            return (
              <div key={t.id} className="card flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={t.full_name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-semibold text-slate-900">{t.full_name}</p>
                      <span className={`badge shrink-0 ${activeBadge}`}>
                        {t.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="flex items-center gap-1.5 truncate text-sm text-slate-500">
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{t.email}</span>
                    </p>
                    <p className="text-xs text-slate-500">{t.subject || 'No subject'}</p>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                    <span>
                      {stats.completed} of {stats.total} completed
                    </span>
                    <span className="font-semibold text-slate-700">{percent}%</span>
                  </div>
                  <ProgressBar
                    value={percent}
                    tone={stats.total > 0 && percent === 100 ? 'emerald' : 'blue'}
                  />
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    className="btn-secondary flex-1"
                    onClick={() => setProgressTarget(t)}
                  >
                    <ClipboardList className="h-4 w-4" />
                    View progress & notes
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label={`Reset password for ${t.full_name}`}
                    onClick={() => {
                      setResetError(null)
                      setNewPassword('')
                      setResetTarget(t)
                    }}
                    disabled={busy}
                  >
                    <KeyRound className="h-4 w-4" />
                  </button>
                  {t.active ? (
                    <button
                      type="button"
                      className="btn-ghost text-red-600 hover:bg-red-50"
                      onClick={() => toggleActive(t)}
                      disabled={busy}
                    >
                      <UserX className="h-4 w-4" />
                      {busy ? 'Saving...' : 'Deactivate'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-ghost text-emerald-700 hover:bg-emerald-50"
                      onClick={() => toggleActive(t)}
                      disabled={busy}
                    >
                      <UserCheck className="h-4 w-4" />
                      {busy ? 'Saving...' : 'Activate'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add teacher */}
      <Modal
        open={addOpen}
        title="Add teacher"
        onClose={adding ? () => {} : () => setAddOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setAddOpen(false)}
              disabled={adding}
            >
              Cancel
            </button>
            <button type="submit" form="add-teacher-form" className="btn-primary" disabled={adding}>
              {adding ? 'Creating...' : 'Create Teacher'}
            </button>
          </>
        }
      >
        <form id="add-teacher-form" onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="label" htmlFor="add-name">Full name</label>
            <input
              id="add-name"
              className="input"
              value={addForm.fullName}
              onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="add-subject">Subject</label>
            <input
              id="add-subject"
              className="input"
              placeholder="e.g. Science"
              value={addForm.subject}
              onChange={(e) => setAddForm({ ...addForm, subject: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="add-email">Email (login)</label>
            <input
              id="add-email"
              type="email"
              className="input"
              value={addForm.email}
              onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
              autoComplete="off"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="add-password">Password</label>
            <input
              id="add-password"
              type="password"
              className="input"
              value={addForm.password}
              onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
              autoComplete="new-password"
              required
            />
            <p className="mt-1 text-xs text-slate-500">
              At least 8 characters. Give this to the teacher privately.
            </p>
          </div>
          {addError && <Alert>{addError}</Alert>}
        </form>
      </Modal>

      {/* Reset password */}
      <Modal
        open={resetTarget !== null}
        title={resetTarget ? `Reset password: ${resetTarget.full_name}` : 'Reset password'}
        onClose={resetting ? () => {} : () => setResetTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setResetTarget(null)}
              disabled={resetting}
            >
              Cancel
            </button>
            <button type="submit" form="reset-form" className="btn-primary" disabled={resetting}>
              {resetting ? 'Saving...' : 'Set new password'}
            </button>
          </>
        }
      >
        <form id="reset-form" onSubmit={handleReset} className="space-y-4">
          <div>
            <label className="label" htmlFor="reset-password">New password</label>
            <input
              id="reset-password"
              type="password"
              className="input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
          </div>
          {resetError && <Alert>{resetError}</Alert>}
        </form>
      </Modal>

      {/* Progress and notes */}
      <Modal
        open={progressTarget !== null}
        title={progressTarget ? `Progress: ${progressTarget.full_name}` : 'Progress'}
        onClose={() => setProgressTarget(null)}
        wide
        footer={
          <button type="button" className="btn-secondary" onClick={() => setProgressTarget(null)}>
            Close
          </button>
        }
      >
        {progressRows.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No modules assigned"
            text="Assign modules from the Assignments page to start tracking progress."
          />
        ) : (
          <ul className="divide-y divide-slate-200">
            {progressRows.map((a) => (
              <li key={a.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{a.module?.title ?? 'Untitled module'}</p>
                  <UrgencyBadge urgency={getUrgency(a.status, a.due_date)} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Due: {formatDate(a.due_date)}
                  {a.status === 'completed' && ` · Completed: ${formatDateTime(a.completed_at)}`}
                </p>
                {a.status === 'completed' && a.completion_note && (
                  <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Completion note
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{a.completion_note}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  )
}