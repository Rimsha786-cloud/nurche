import { useState, type FormEvent } from 'react'
import { Modal } from './Modal'
import { Alert } from './ui'
import { createUser } from '../lib/usersApi'
import { errorMessage } from '../lib/format'

const initialForm = { fullName: '', email: '', password: '', confirm: '' }

export function SetupWizard({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (message: string) => void
}) {
  const [form, setForm] = useState(initialForm)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function update(field: keyof typeof initialForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (form.fullName.trim().length < 2) {
      setError('Enter the administrator full name.')
      return
    }
    if (!form.email.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (form.password !== form.confirm) {
      setError('The passwords do not match.')
      return
    }

    setBusy(true)
    try {
      await createUser({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        role: 'admin',
      })
      setForm(initialForm)
      onCreated('Administrator account created. Sign in with your new email and password.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title="First-time setup"
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="setup-form" className="btn-primary" disabled={busy}>
            {busy ? 'Creating...' : 'Create administrator'}
          </button>
        </>
      }
    >
      <form id="setup-form" onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          This creates the first administrator account. It works only while no administrator exists.
        </p>

        <div>
          <label className="label" htmlFor="setup-name">Full name</label>
          <input
            id="setup-name"
            className="input"
            value={form.fullName}
            onChange={(e) => update('fullName', e.target.value)}
            autoComplete="name"
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="setup-email">Work email</label>
          <input
            id="setup-email"
            type="email"
            className="input"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="setup-password">Password</label>
          <input
            id="setup-password"
            type="password"
            className="input"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
          <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
        </div>

        <div>
          <label className="label" htmlFor="setup-confirm">Confirm password</label>
          <input
            id="setup-confirm"
            type="password"
            className="input"
            value={form.confirm}
            onChange={(e) => update('confirm', e.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        {error && <Alert>{error}</Alert>}
      </form>
    </Modal>
  )
}