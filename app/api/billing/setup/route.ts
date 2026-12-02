import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requireApiUser } from '@/lib/api-auth'
import { getTeamOwnerId } from '@/lib/team'
import {
  createSkipTraceSetupSession,
  ensureStripeCustomer,
  stripeClient,
} from '@/lib/stripe-card'
import { stripeBillingConfigured } from '@/lib/skip-trace-gate'

export const dynamic = 'force-dynamic'

/**
 * Stripe Checkout in setup mode — save a card or US bank account for
 * month-end skip-trace charges. There is no monthly fee. Team members
 * inherit the team admin's payment method; only the workspace owner
 * (or an unprovisioned individual) can add one.
 */
export async function POST(req: NextRequest) {
  const gate = await requireApiUser(req, { requireAgreement: false })
  if (gate.error) return gate.error

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (!stripeBillingConfigured() || !appUrl) {
    return NextResponse.json(
      { success: false, data: null, error: 'Stripe billing is not configured' },
      { status: 500 },
    )
  }

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )

  const { data: sub } = await admin
    .from('subscriptions')
    .select('team_owner_id')
    .eq('user_id', gate.user.id)
    .maybeSingle()

  const workspaceId =
    getTeamOwnerId(
      gate.user.user_metadata as Record<string, unknown>,
      (sub as { team_owner_id?: string | null } | null)?.team_owner_id,
    ) || gate.user.id

  if (workspaceId !== gate.user.id) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error:
          'Your team admin manages the payment method on file. Ask them to add a card or bank account on Account.',
      },
      { status: 403 },
    )
  }

  const body = (await req.json().catch(() => ({}))) as { return_path?: string }
  const rawReturn = String(body.return_path ?? '/account').trim()
  const returnPath =
    rawReturn.startsWith('/') && !rawReturn.startsWith('//') ? rawReturn : '/account'

  try {
    const stripe = stripeClient()
    const customerId = await ensureStripeCustomer(stripe, admin, {
      userId: gate.user.id,
      email: gate.user.email,
    })

    const checkoutSession = await createSkipTraceSetupSession(stripe, {
      customerId,
      userId: gate.user.id,
      returnPath,
      successUrl: `${appUrl}/api/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${appUrl}${returnPath}`,
    })

    return NextResponse.json({
      success: true,
      data: { url: checkoutSession.url },
      error: null,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('Skip-trace card setup failed:', message)
    return NextResponse.json(
      { success: false, data: null, error: message || 'Could not start card setup' },
      { status: 500 },
    )
  }
}
