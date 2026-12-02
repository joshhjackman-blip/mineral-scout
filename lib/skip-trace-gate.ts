/**
 * Skip-trace payment gate. The rest of the product stays free (no monthly
 * fee). Live lookups need a card or bank account on the team admin so
 * month-end $1 phone-hit charges can collect.
 *
 * Fail-open when Stripe is not configured (local / preview) or when the
 * has_card columns are not migrated yet — skip-trace must not 500.
 */

export const SKIP_TRACE_CARD_ACCOUNT_PATH = '/account'

export type SkipTraceGateError = 'card_required' | 'payment_failed'

export type SkipTraceGate =
  | { ok: true }
  | {
      ok: false
      error: SkipTraceGateError
      status: 402
      message: string
      redirect: typeof SKIP_TRACE_CARD_ACCOUNT_PATH
    }

export const SKIP_TRACE_NO_MONTHLY_FEE =
  'There is no monthly fee. Payment is only for skip-tracing.'

export const SKIP_TRACE_CARD_REQUIRED_MESSAGE =
  'Add a card or bank account to run skip-traces. There is no monthly fee — we only charge $1 per phone hit at month end. Cache hits, misses, and email-only stay free.'

export const SKIP_TRACE_PAYMENT_FAILED_MESSAGE =
  "Last month's skip-trace charge did not go through. Update the payment method on Account, then try again."

export const ONBOARD_PAYMENT_REQUIRED_MESSAGE =
  'Add a card or bank account before opening the map. There is no monthly fee — it is only used for skip-tracing ($1 per phone hit at month end).'

export function skipTracePaymentGate(input: {
  waived?: boolean
  stripeConfigured?: boolean
  gateReady?: boolean
  hasCard?: boolean
  pastDue?: boolean
  /** false for shared-cache hits (free). Live provider calls need a card. */
  liveLookup?: boolean
}): SkipTraceGate {
  if (input.waived) return { ok: true }
  if (!input.stripeConfigured) return { ok: true }
  if (!input.gateReady) return { ok: true }
  if (input.pastDue) {
    return {
      ok: false,
      error: 'payment_failed',
      status: 402,
      message: SKIP_TRACE_PAYMENT_FAILED_MESSAGE,
      redirect: SKIP_TRACE_CARD_ACCOUNT_PATH,
    }
  }
  if (input.liveLookup === false) return { ok: true }
  if (!input.hasCard) {
    return {
      ok: false,
      error: 'card_required',
      status: 402,
      message: SKIP_TRACE_CARD_REQUIRED_MESSAGE,
      redirect: SKIP_TRACE_CARD_ACCOUNT_PATH,
    }
  }
  return { ok: true }
}

export function stripeBillingConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim())
}

/** New workspace owners must finish /onboard (agreement + payment method). */
export function userNeedsOnboard(
  metadata: Record<string, unknown> | null | undefined,
): boolean {
  return metadata?.needs_onboard === true
}

export function onboardFinishBlocked(input: {
  stripeConfigured: boolean
  hasCard: boolean
}): string | null {
  if (input.stripeConfigured && !input.hasCard) {
    return ONBOARD_PAYMENT_REQUIRED_MESSAGE
  }
  return null
}

/** Workspace owners with no payment method see the skip-trace card popup. */
export function shouldPromptSkipTracePayment(input: {
  stripeConfigured?: boolean
  waived?: boolean
  canManageCard?: boolean
  hasCard?: boolean
}): boolean {
  if (!input.stripeConfigured) return false
  if (input.waived) return false
  if (!input.canManageCard) return false
  return !input.hasCard
}

export function needsOnboardRedirect(input: {
  path: string
  isLoggedIn: boolean
  isPublicPage: boolean
  isPlatformAdmin?: boolean
  metadata: Record<string, unknown> | null | undefined
}): boolean {
  if (!input.isLoggedIn || input.isPublicPage || input.isPlatformAdmin) return false
  if (!userNeedsOnboard(input.metadata)) return false
  const path = input.path
  if (
    path.startsWith('/onboard') ||
    path.startsWith('/legal') ||
    path.startsWith('/auth')
  ) {
    return false
  }
  return true
}
