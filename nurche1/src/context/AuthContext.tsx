import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Profile } from '../lib/types'

const DEACTIVATED_MESSAGE = 'Your account has been deactivated. Contact your administrator.'
const PROFILE_CHECK_MS = 60_000

interface AuthContextValue {
  session: Session | null
  profile: Profile | null
  loading: boolean
  authNotice: string | null
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data as Profile | null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [authNotice, setAuthNotice] = useState<string | null>(null)

  const clearSession = useCallback(() => {
    setSession(null)
    setProfile(null)
  }, [])

  // Signs the user out and explains why.
  const rejectAndSignOut = useCallback(async (message: string) => {
    await supabase.auth.signOut()
    clearSession()
    setAuthNotice(message)
  }, [clearSession])

  const syncSession = useCallback(async (nextSession: Session | null) => {
    if (!nextSession) {
      clearSession()
      return
    }
    try {
      const p = await fetchProfile(nextSession.user.id)
      if (!p) {
        await rejectAndSignOut('Your account is not set up yet. Ask an administrator for help.')
        return
      }
      if (!p.active) {
        await rejectAndSignOut(DEACTIVATED_MESSAGE)
        return
      }
      setSession(nextSession)
      setProfile(p)
    } catch {
      await rejectAndSignOut('We could not load your account. Please try again.')
    }
  }, [clearSession, rejectAndSignOut])

  // Load any existing session when the page opens, and react to sign-in and sign-out.
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    let cancelled = false

    async function init() {
      try {
        const { data } = await supabase.auth.getSession()
        await syncSession(data.session)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void init()

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // Defer Supabase calls so they don't run inside the auth callback.
      setTimeout(() => {
        if (event === 'SIGNED_OUT') {
          clearSession()
        } else if (event === 'SIGNED_IN') {
          void syncSession(nextSession)
        }
      }, 0)
    })

    return () => {
      cancelled = true
      listener.subscription.unsubscribe()
    }
  }, [clearSession, syncSession])

  // Check every minute that the signed-in account is still active.
  const userId = session?.user.id

  useEffect(() => {
    if (!userId) return
    const timer = window.setInterval(async () => {
      try {
        const p = await fetchProfile(userId)
        if (!p || !p.active) {
          await rejectAndSignOut(DEACTIVATED_MESSAGE)
        }
      } catch {
        // Ignore temporary network errors. The next check will try again.
      }
    }, PROFILE_CHECK_MS)
    return () => window.clearInterval(timer)
  }, [userId, rejectAndSignOut])

  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    setAuthNotice(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (!error) return null
    if (error.message.toLowerCase().includes('banned')) return DEACTIVATED_MESSAGE
    if (error.status === 400) return 'The email or password is incorrect. Please try again.'
    return error.message
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    clearSession()
  }, [clearSession])

  const value = useMemo<AuthContextValue>(
    () => ({ session, profile, loading, authNotice, signIn, signOut }),
    [session, profile, loading, authNotice, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}