import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { BookOpen, Clock, Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { Alert, EmptyState, PageHeader, Spinner } from '../../components/ui'
import { Modal } from '../../components/Modal'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { fetchModules, saveModule, deleteModule } from '../../lib/api'
import { errorMessage, formatMinutes } from '../../lib/format'
import type { ModuleInput, TrainingModule } from '../../lib/types'

const emptyForm = {
  title: '',
  category: '',
  durationMinutes: '30',
  description: '',
  content: '',
}

type FormState = typeof emptyForm

export function AdminModulesPage() {
  const [modules, setModules] = useState<TrainingModule[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<TrainingModule | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [deleting, setDeleting] = useState<TrainingModule | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setModules((await fetchModules()) as TrainingModule[])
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

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormError(null)
    setFormOpen(true)
  }

  function openEdit(module: TrainingModule) {
    setEditing(module)
    setForm({
      title: module.title,
      category: module.category,
      durationMinutes: String(module.duration_minutes),
      description: module.description,
      content: module.content,
    })
    setFormError(null)
    setFormOpen(true)
  }

  function update(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const title = form.title.trim()
    const duration = Number(form.durationMinutes)

    if (title.length < 3 || title.length > 150) {
      setFormError('Title must be 3 to 150 characters.')
      return
    }
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      setFormError('Duration must be a whole number of minutes from 1 to 1440.')
      return
    }

    const input: ModuleInput = {
      title,
      category: form.category.trim() || 'General',
      duration_minutes: duration,
      description: form.description.trim(),
      content: form.content.trim(),
    }

    setSaving(true)
    try {
      await saveModule(input, editing?.id)
      setFormOpen(false)
      setNotice(editing ? 'Module updated.' : 'Module created.')
      await load()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await deleteModule(deleting.id)
      setDeleting(null)
      setNotice('Module deleted. Its assignments were removed too.')
      await load()
    } catch (err) {
      setDeleteError(errorMessage(err))
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Training modules"
        description="Create and edit the training content teachers complete."
        actions={
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add module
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
        <Spinner label="Loading modules..." />
      ) : modules.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="No modules yet"
            text="Add your first training module to get started."
          />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map((m) => (
            <div key={m.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="badge bg-blue-50 text-blue-700 ring-1 ring-blue-200">
                  <Tag className="mr-1 h-3 w-3" />
                  {m.category}
                </span>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => openEdit(m)}
                    aria-label={`Edit ${m.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => {
                      setDeleteError(null)
                      setDeleting(m)
                    }}
                    aria-label={`Delete ${m.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <h3 className="mt-4 text-base font-semibold text-slate-900">{m.title}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                {m.description || 'No description'}
              </p>

              <div className="mt-auto flex items-center gap-1.5 pt-5 text-sm text-slate-500">
                <Clock className="h-4 w-4" />
                {formatMinutes(m.duration_minutes)}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit module' : 'Add module'}
        onClose={saving ? () => {} : () => setFormOpen(false)}
        wide
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" form="module-form" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Create module'}
            </button>
          </>
        }
      >
        <form id="module-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="module-title">Title</label>
              <input
                id="module-title"
                className="input"
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="module-category">Category</label>
              <input
                id="module-category"
                className="input"
                placeholder="General"
                value={form.category}
                onChange={(e) => update('category', e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="module-duration">Duration (minutes)</label>
              <input
                id="module-duration"
                type="number"
                min={1}
                max={1440}
                className="input"
                value={form.durationMinutes}
                onChange={(e) => update('durationMinutes', e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="module-description">Short description</label>
            <textarea
              id="module-description"
              className="input"
              rows={2}
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="module-content">Module content</label>
            <textarea
              id="module-content"
              className="input"
              rows={8}
              placeholder="Write the training text teachers will read. Plain text only."
              value={form.content}
              onChange={(e) => update('content', e.target.value)}
            />
          </div>

          {formError && <Alert>{formError}</Alert>}
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete module?"
        message={
          deleting
            ? `"${deleting.title}" and all teacher assignments for it will be removed. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete module"
        busy={deleteBusy}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}