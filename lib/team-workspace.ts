import type { SupabaseClient } from '@supabase/supabase-js'
import { seatsNeededForInvite } from '@/lib/team'

/**
 * Make sure the signed-in user owns an active workspace with enough seats
 * to cover this invite. First invite turns an unprovisioned user into a
 * team admin — they do not need a platform admin to provision them first.
 */
export async function ensureOwnerWorkspace(
  adminClient: SupabaseClient,
  input: {
    ownerId: string
    metadata: Record<string, unknown>
    currentSeatCount?: number | null
    currentMemberCount: number
    alreadyOnTeam: boolean
  },
): Promise<{ seatCount: number }> {
  const seatCount = seatsNeededForInvite({
    currentSeatCount: input.currentSeatCount,
    currentMemberCount: input.currentMemberCount,
    alreadyOnTeam: input.alreadyOnTeam,
  })
  const now = new Date().toISOString()

  const { error: subError } = await adminClient.from('subscriptions').upsert(
    {
      user_id: input.ownerId,
      status: 'active',
      seat_count: seatCount,
      team_owner_id: null,
      updated_at: now,
    },
    { onConflict: 'user_id' },
  )
  if (subError) throw new Error(subError.message)

  const { error: metaError } = await adminClient.auth.admin.updateUserById(input.ownerId, {
    user_metadata: {
      ...input.metadata,
      team_role: 'admin',
      team_owner_id: null,
      seat_count: seatCount,
      subscription_status: 'active',
    },
  })
  if (metaError) throw new Error(metaError.message)

  return { seatCount }
}
