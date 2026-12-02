import assert from 'node:assert/strict'
import {
  ONBOARD_PAYMENT_REQUIRED_MESSAGE,
  SKIP_TRACE_CARD_REQUIRED_MESSAGE,
  SKIP_TRACE_NO_MONTHLY_FEE,
  SKIP_TRACE_PAYMENT_FAILED_MESSAGE,
  needsOnboardRedirect,
  onboardFinishBlocked,
  shouldPromptSkipTracePayment,
  skipTracePaymentGate,
  userNeedsOnboard,
} from './skip-trace-gate'

assert.equal(skipTracePaymentGate({ waived: true, liveLookup: true }).ok, true)
assert.equal(
  skipTracePaymentGate({
    stripeConfigured: false,
    gateReady: true,
    hasCard: false,
    liveLookup: true,
  }).ok,
  true,
)
assert.equal(
  skipTracePaymentGate({
    stripeConfigured: true,
    gateReady: false,
    hasCard: false,
    liveLookup: true,
  }).ok,
  true,
)

const cache = skipTracePaymentGate({
  stripeConfigured: true,
  gateReady: true,
  hasCard: false,
  liveLookup: false,
})
assert.equal(cache.ok, true)

const noCard = skipTracePaymentGate({
  stripeConfigured: true,
  gateReady: true,
  hasCard: false,
  liveLookup: true,
})
assert.equal(noCard.ok, false)
if (!noCard.ok) {
  assert.equal(noCard.error, 'card_required')
  assert.equal(noCard.status, 402)
  assert.equal(noCard.redirect, '/account')
  assert.equal(noCard.message, SKIP_TRACE_CARD_REQUIRED_MESSAGE)
}

const pastDueCache = skipTracePaymentGate({
  stripeConfigured: true,
  gateReady: true,
  hasCard: true,
  pastDue: true,
  liveLookup: false,
})
assert.equal(pastDueCache.ok, false)
if (!pastDueCache.ok) {
  assert.equal(pastDueCache.error, 'payment_failed')
  assert.equal(pastDueCache.message, SKIP_TRACE_PAYMENT_FAILED_MESSAGE)
}

const ready = skipTracePaymentGate({
  stripeConfigured: true,
  gateReady: true,
  hasCard: true,
  pastDue: false,
  liveLookup: true,
})
assert.equal(ready.ok, true)

assert.equal(SKIP_TRACE_NO_MONTHLY_FEE.includes('no monthly fee'), true)
assert.equal(SKIP_TRACE_CARD_REQUIRED_MESSAGE.includes('no monthly fee'), true)
assert.equal(SKIP_TRACE_CARD_REQUIRED_MESSAGE.toLowerCase().includes('skip-trace'), true)

assert.equal(userNeedsOnboard({ needs_onboard: true }), true)
assert.equal(userNeedsOnboard({ needs_onboard: false }), false)
assert.equal(userNeedsOnboard({}), false)
assert.equal(onboardFinishBlocked({ stripeConfigured: true, hasCard: false }), ONBOARD_PAYMENT_REQUIRED_MESSAGE)
assert.equal(onboardFinishBlocked({ stripeConfigured: true, hasCard: true }), null)
assert.equal(onboardFinishBlocked({ stripeConfigured: false, hasCard: false }), null)

assert.equal(
  shouldPromptSkipTracePayment({
    stripeConfigured: true,
    waived: false,
    canManageCard: true,
    hasCard: false,
  }),
  true,
)
assert.equal(
  shouldPromptSkipTracePayment({
    stripeConfigured: true,
    waived: false,
    canManageCard: true,
    hasCard: true,
  }),
  false,
)
assert.equal(
  shouldPromptSkipTracePayment({
    stripeConfigured: true,
    waived: true,
    canManageCard: true,
    hasCard: false,
  }),
  false,
)
assert.equal(
  shouldPromptSkipTracePayment({
    stripeConfigured: true,
    waived: false,
    canManageCard: false,
    hasCard: false,
  }),
  false,
)

assert.equal(
  needsOnboardRedirect({
    path: '/',
    isLoggedIn: true,
    isPublicPage: false,
    metadata: { needs_onboard: true },
  }),
  true,
)
assert.equal(
  needsOnboardRedirect({
    path: '/account',
    isLoggedIn: true,
    isPublicPage: false,
    metadata: { needs_onboard: true },
  }),
  true,
)
assert.equal(
  needsOnboardRedirect({
    path: '/onboard',
    isLoggedIn: true,
    isPublicPage: false,
    metadata: { needs_onboard: true },
  }),
  false,
)
assert.equal(
  needsOnboardRedirect({
    path: '/',
    isLoggedIn: true,
    isPublicPage: false,
    metadata: { team_role: 'admin' },
  }),
  false,
)

console.log('skip-trace-gate.test.ts ok')
