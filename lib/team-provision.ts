import type { SupabaseClient, User } from '@supabase/supabase-js'
import { findUserByEmail } from '@/lib/auth-users'
import { inviteAuthUser } from '@/lib/auth-invite'
import { teamAdminInviteRedirect } from '@/lib/team-admin-invite'

export type ProvisionTeamAdminResult = {
  user: User
  invited: boolean
  emailed: boolean
  emailId?: string
  emailError?: string
  actionUrl?: string
  seatCount: number
}

/**
 * Create (or reuse) a team-admin Auth user, email a join link via Resend,
 * and upsert their workspace subscription. Same path as Admin → Teams.
 */
export async function provisionTeamAdmin(
  adminClient: SupabaseClient,
  input: {
    email: string
    seatCount?: number
    inviterUserId?: string | null
    inviterEmail?: string | null
  },
): Promise<ProvisionTeamAdminResult> {
  const email = input.email.toLowerCase().trim()
  const seatCount = Math.max(1, Math.min(100, Number(input.seatCount ?? 5) || 5))

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Valid admin email required')
  }

  const existing = await findUserByEmail(adminClient, email)
  const result = await inviteAuthUser(adminClient, {
    email,
    kind: 'team_admin',
    metadata: {
      team_role: 'admin',
      team_owner_id: null,
      subscription_status: 'active',
      seat_count: seatCount,
      is_admin: Boolean(existing?.user_metadata?.is_admin),
      // Existing accounts (e.g. Brad) keep the in-app skip-trace card popup.
      // Brand-new workspace owners must finish /onboard with a payment method.
      ...(existing ? {} : { needs_onboard: true }),
    },
    redirectTo: teamAdminInviteRedirect(email, Boolean(existing)),
    inviterUserId: input.inviterUserId,
    inviterEmail: input.inviterEmail,
  })

  const { error: subError } = await adminClient.from('subscriptions').upsert(
    {
      user_id: result.user.id,
      status: 'active',
      seat_count: seatCount,
      team_owner_id: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )
  if (subError) throw new Error(subError.message)

  return {
    user: result.user,
    invited: result.created || !result.user.last_sign_in_at,
    emailed: result.emailed,
    emailId: result.emailId,
    emailError: result.emailError,
    actionUrl: result.actionUrl,
    seatCount,
  }
}
