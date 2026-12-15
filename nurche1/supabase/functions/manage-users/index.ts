// Runs on Supabase servers (Deno), not in the browser.
import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function adminClient(): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
}

async function countAdmins(db: SupabaseClient): Promise<number> {
  const { count, error } = await db
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
  if (error) throw error
  return count ?? 0
}

// Returns the caller's user id if they are an active admin, otherwise null.
async function getAdminId(db: SupabaseClient, req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace('Bearer ', '')
  if (!token) return null

  const { data, error } = await db.auth.getUser(token)
  if (error || !data.user) return null

  const { data: profile } = await db
    .from('profiles')
    .select('role, active')
    .eq('id', data.user.id)
    .maybeSingle()

  if (!profile || profile.role !== 'admin' || !profile.active) return null
  return data.user.id
}

async function checkSetup(db: SupabaseClient) {
  return json({ needsSetup: (await countAdmins(db)) === 0 })
}

async function createUser(db: SupabaseClient, req: Request, body: Record<string, unknown>) {
  const email = String(body.email ?? '').trim().toLowerCase()
  const password = String(body.password ?? '')
  const fullName = String(body.fullName ?? '').trim()
  const role = body.role
  const subject = String(body.subject ?? '').trim()

  if (!EMAIL_PATTERN.test(email)) return json({ error: 'Enter a valid email address.' }, 400)
  if (password.length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400)
  if (fullName.length < 2 || fullName.length > 120) {
    return json({ error: 'Full name must be 2 to 120 characters.' }, 400)
  }
  if (role !== 'admin' && role !== 'teacher') {
    return json({ error: 'Role must be admin or teacher.' }, 400)
  }
  if (subject.length > 80) return json({ error: 'Subject must be 80 characters or fewer.' }, 400)

  // The first admin can be created without signing in, but only when no admin exists yet.
  const bootstrap = role === 'admin' && (await countAdmins(db)) === 0
  if (!bootstrap) {
    const callerId = await getAdminId(db, req)
    if (!callerId) return json({ error: 'Only an active administrator can create accounts.' }, 403)
  }

  const { data: created, error: createError } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (createError || !created.user) {
    const message = createError?.message ?? 'Could not create the account.'
    return json(
      { error: message.includes('already') ? 'An account with this email already exists.' : message },
      400,
    )
  }

  const { error: profileError } = await db.from('profiles').insert({
    id: created.user.id,
    email,
    full_name: fullName,
    role,
    subject: role === 'teacher' && subject ? subject : null,
    active: true,
  })

  if (profileError) {
    // Roll back the login account so no orphan user is left behind.
    await db.auth.admin.deleteUser(created.user.id)
    return json({ error: 'Could not save the profile. The account was not created.' }, 400)
  }

  return json({ id: created.user.id, email }, 201)
}

async function updateUser(db: SupabaseClient, req: Request, body: Record<string, unknown>) {
  const callerId = await getAdminId(db, req)
  if (!callerId) return json({ error: 'Only an active administrator can update accounts.' }, 403)

  const userId = String(body.userId ?? '')
  if (!userId) return json({ error: 'Missing user id.' }, 400)

  const { data: target } = await db.from('profiles').select('id').eq('id', userId).maybeSingle()
  if (!target) return json({ error: 'Account not found.' }, 404)

  const changes: Record<string, unknown> = {}

  if (typeof body.fullName === 'string') {
    const name = body.fullName.trim()
    if (name.length < 2 || name.length > 120) {
      return json({ error: 'Full name must be 2 to 120 characters.' }, 400)
    }
    changes.full_name = name
  }

  if (typeof body.subject === 'string') {
    changes.subject = body.subject.trim() || null
  }

  if (typeof body.active === 'boolean') {
    if (userId === callerId && !body.active) {
      return json({ error: 'You cannot deactivate your own account.' }, 400)
    }
    changes.active = body.active
  }

  if (typeof body.password === 'string' && body.password.length > 0) {
    if (body.password.length < 8) {
      return json({ error: 'Password must be at least 8 characters.' }, 400)
    }
    const { error } = await db.auth.admin.updateUserById(userId, { password: body.password })
    if (error) return json({ error: error.message }, 400)
  }

  if (typeof body.active === 'boolean') {
    // A long ban blocks new sign-ins; 'none' lifts it.
    const { error } = await db.auth.admin.updateUserById(userId, {
      ban_duration: body.active ? 'none' : '876000h',
    })
    if (error) return json({ error: error.message }, 400)
  }

  if (Object.keys(changes).length > 0) {
    const { error } = await db.from('profiles').update(changes).eq('id', userId)
    if (error) return json({ error: error.message }, 400)
  }

  return json({ ok: true })
}

async function deleteUser(db: SupabaseClient, req: Request, body: Record<string, unknown>) {
  const callerId = await getAdminId(db, req)
  if (!callerId) return json({ error: 'Only an active administrator can delete accounts.' }, 403)

  const userId = String(body.userId ?? '')
  if (!userId) return json({ error: 'Missing user id.' }, 400)
  if (userId === callerId) return json({ error: 'You cannot delete your own account.' }, 400)

  // Deleting the login user also deletes the profile and its assignments (cascade).
  const { error } = await db.auth.admin.deleteUser(userId)
  if (error) return json({ error: error.message }, 400)

  return json({ ok: true })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Request body must be valid JSON.' }, 400)
  }

  const db = adminClient()

  try {
    switch (body.action) {
      case 'check-setup':
        return await checkSetup(db)
      case 'create':
        return await createUser(db, req, body)
      case 'update':
        return await updateUser(db, req, body)
      case 'delete':
        return await deleteUser(db, req, body)
      default:
        return json({ error: 'Unknown action.' }, 400)
    }
  } catch (err) {
    console.error(err)
    return json({ error: 'Something went wrong on the server.' }, 500)
  }
})