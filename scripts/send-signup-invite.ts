/**
 * Provision a team admin and email a join link through the same Resend
 * path as Admin → Teams.
 *
 *   npx tsx scripts/send-signup-invite.ts brad@bostickfamilyint.com [seatCount]
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY,
 * and NEXT_PUBLIC_APP_URL (falls back to https://getmineralmap.com).
 */
import { createClient } from '@supabase/supabase-js'
import { provisionTeamAdmin } from '../lib/team-provision'

async function main() {
  const email = String(process.argv[2] ?? '')
    .toLowerCase()
    .trim()
  const seatCount = Number(process.argv[3] ?? 5) || 5

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npx tsx scripts/send-signup-invite.ts <email> [seatCount]')
    process.exit(1)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!supabaseUrl || !serviceKey) {
    console.error(
      'Missing NEXT_PUBLIC_SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY',
    )
    process.exit(2)
  }
  if (!process.env.RESEND_API_KEY?.trim()) {
    console.error('Missing RESEND_API_KEY')
    process.exit(2)
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const result = await provisionTeamAdmin(admin, { email, seatCount })
  console.log(
    JSON.stringify(
      {
        success: true,
        email,
        user_id: result.user.id,
        invited: result.invited,
        emailed: result.emailed,
        email_id: result.emailId ?? null,
        email_error: result.emailError ?? null,
        action_url: result.actionUrl ?? null,
        seat_count: result.seatCount,
      },
      null,
      2,
    ),
  )
  if (!result.emailed) process.exit(3)
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
