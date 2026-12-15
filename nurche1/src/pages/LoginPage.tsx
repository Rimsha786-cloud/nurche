import { useEffect, useState, type FormEvent } from 'react'
import { BookOpen, ShieldCheck, UserPlus, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Alert } from '../components/ui'
import { SetupWizard } from '../components/SetupWizard'
import { checkSetup } from '../lib/usersApi'
import { isSupabaseConfigured } from '../lib/supabase'

export function LoginPage() {
  const { signIn, authNotice } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [needsSetup, setNeedsSetup] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)

  // Ask the server whether an admin exists yet. The setup card only appears if none does.
  useEffect(() => {
    if (!isSupabaseConfigured) return
    checkSetup()
      .then((result: { needsSetup?: boolean }) => setNeedsSetup(Boolean(result?.needsSetup)))
      .catch(() => setNeedsSetup(false))
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    if (!email.includes('@') || password.length === 0) {
      setError('Enter your work email and password.')
      return
    }

    setBusy(true)
    const message = await signIn(email, password)
    setBusy(false)
    if (message) setError(message)
    // On success, the app switches screens automatically.
  }

  const shownError = error ?? authNotice

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="hidden flex-col justify-between bg-navy-950 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-lg font-bold">
            N
          </div>
          <span className="text-lg font-bold tracking-tight">Nurche</span>
        </div>

        <div className="max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Build confident teachers through continuous learning.
          </h2>
          <p className="mt-4 text-navy-200">
            Assign training, track progress, and read completion notes in one place.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-navy-100">
            <li className="flex items-center gap-3">
              <BookOpen className="h-5 w-5 text-blue-300" /> Structured training modules
            </li>
            <li className="flex items-center gap-3">
              <Users className="h-5 w-5 text-blue-300" /> Assignments for individual teachers
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-blue-300" /> Accounts managed by administrators only
            </li>
          </ul>
        </div>

        <p className="text-xs text-navy-300">Nurche Teacher Training</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
              N
            </div>
            <span className="text-lg font-bold text-navy-900">Nurche</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-500">
            Sign in with the account your administrator created.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label className="label" htmlFor="login-email">
                Work email
              </label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="you@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="label" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            {shownError && <Alert>{shownError}</Alert>}
            {success && <Alert tone="success">{success}</Alert>}

            <button type="submit" className="btn-primary w-full py-2.5" disabled={busy}>
              {busy ? 'Logging in...' : 'Log in to Nurche'}
            </button>
          </form>

          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5">
            {needsSetup ? (
              <>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <UserPlus className="h-4 w-4 text-blue-600" />
                  First-time setup
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  No administrator exists yet. Create the first administrator account to get started.
                </p>
                <button
                  type="button"
                  className="btn-secondary mt-4 w-full"
                  onClick={() => setSetupOpen(true)}
                >
                  Set up administrator
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <UserPlus className="h-4 w-4 text-blue-600" />
                  New teacher or staff member?
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Accounts are created by your administrator. Ask them to add you, then sign in
                  here with the email and password they give you.
                </p>
              </>
            )}
          </div>
        </div>
      </main>

      <SetupWizard
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        onCreated={(message) => {
          setSetupOpen(false)
          setNeedsSetup(false)
          setSuccess(message)
        }}
      />
    </div>
  )
}