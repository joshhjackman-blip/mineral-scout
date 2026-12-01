import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import {
  canInviteTeammates,
  getTeamOwnerId,
  inviteSeatCapacity,
  resolveTeamRole,
} from '@/lib/team'
import { inviteAuthUser } from '@/lib/auth-invite'
import { ensureOwnerWorkspace } from '@/lib/team-workspace'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { email?: string }
  const normalizedEmail = body.email?.toLowerCase().trim()
  if (!normalizedEmail) {
    return NextResponse.json({ error: 'Email required' }, { status: 400 })
  }

  const cookieStore = cookies()
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll() {
          // No cookie writes needed for this endpoint.
        },
      },
    }
  )
  const {
    data: { session },
  } = await supabaseAuth.auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: sub } = await adminClient
    .from('subscriptions')
    .select('status, seat_count, team_owner_id')
    .eq('user_id', session.user.id)
    .maybeSingle()

  const metadata = (session.user.user_metadata ?? {}) as Record<string, unknown>
  const role = resolveTeamRole({
    metadata,
    email: session.user.email,
    subscription: sub,
  })

  // Invited seats cannot invite; workspace owners (including first-time
  // unprovisioned users) can start their own team from Account.
  if (role === 'team_member' || !canInviteTeammates(role)) {
    return NextResponse.json(
      { error: 'Only your team admin can invite members.' },
      { status: 403 },
    )
  }

  // Belt-and-suspenders: metadata/sub team_owner_id means member.
  if (getTeamOwnerId(metadata, sub?.team_owner_id)) {
    return NextResponse.json(
      { error: 'Only your team admin can invite members.' },
      { status: 403 },
    )
  }

  if (normalizedEmail === (session.user.email ?? '').toLowerCase()) {
    return NextResponse.json({ error: 'You cannot invite yourself.' }, { status: 400 })
  }

  const { data: existingMembers } = await adminClient
    .from('team_members')
    .select('id, status, invite_email')
    .eq('owner_id', session.user.id)
    .neq('status', 'revoked')

  const alreadyOnTeam = (existingMembers ?? []).some(
    (row) =>
      String((row as { invite_email?: string }).invite_email ?? '').toLowerCase() ===
      normalizedEmail,
  )

  let seatLimit = Number(sub?.seat_count ?? 0)
  try {
    const workspace = await ensureOwnerWorkspace(adminClient, {
      ownerId: session.user.id,
      metadata,
      currentSeatCount: seatLimit,
      currentMemberCount: existingMembers?.length ?? 0,
      alreadyOnTeam,
    })
    seatLimit = workspace.seatCount
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json(
      { error: message || 'Failed to provision your workspace' },
      { status: 500 },
    )
  }
  const capacity = inviteSeatCapacity(seatLimit)

  const { error: inviteError } = await adminClient.from('team_members').upsert(
    {
      owner_id: session.user.id,
      invite_email: normalizedEmail,
      status: 'pending',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'owner_id,invite_email' }
  )

  if (inviteError) {
    return NextResponse.json({ error: inviteError.message }, { status: 500 })
  }

  const invitePath = `/auth?invite=${session.user.id}&email=${encodeURIComponent(normalizedEmail)}`

  let emailed = false
  let emailError: string | undefined
  let emailId: string | undefined
  let actionUrl: string | undefined
  try {
    const result = await inviteAuthUser(adminClient, {
      email: normalizedEmail,
      kind: 'team_member',
      metadata: {
        subscription_status: 'active',
        team_owner_id: session.user.id,
        team_role: 'member',
        is_admin: false,
      },
      redirectTo: invitePath,
      inviterUserId: session.user.id,
      inviterEmail: session.user.email,
    })
    emailed = result.emailed
    emailError = result.emailError
    emailId = result.emailId
    actionUrl = result.actionUrl
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json(
      { error: message || 'Failed to send invite' },
      { status: 500 },
    )
  }

  return NextResponse.json({
    success: true,
    email: normalizedEmail,
    emailed,
    email_id: emailId ?? null,
    email_error: emailError ?? null,
    action_url: actionUrl ?? null,
    seats: {
      total: seatLimit,
      used: 1 + (existingMembers?.length ?? 0) + (alreadyOnTeam ? 0 : 1),
      capacity,
    },
  })
}
