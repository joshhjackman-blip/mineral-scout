import assert from 'node:assert/strict'
import {
  SKIP_TRACE_SETUP_PAYMENT_METHODS,
  SKIP_TRACE_SETUP_PAYMENT_METHODS_CARD_ONLY,
  isUnsupportedBankSetupError,
  savedCardFromPaymentMethod,
} from './stripe-card'

assert.deepEqual([...SKIP_TRACE_SETUP_PAYMENT_METHODS], ['card', 'us_bank_account'])
assert.deepEqual([...SKIP_TRACE_SETUP_PAYMENT_METHODS_CARD_ONLY], ['card'])

assert.deepEqual(
  savedCardFromPaymentMethod({
    type: 'card',
    card: { brand: 'visa', last4: '4242' },
  }),
  { brand: 'visa', last4: '4242' },
)
assert.deepEqual(
  savedCardFromPaymentMethod({
    type: 'us_bank_account',
    us_bank_account: { bank_name: 'Chase', last4: '6789' },
  }),
  { brand: 'Chase', last4: '6789' },
)
assert.equal(isUnsupportedBankSetupError(new Error('Invalid us_bank_account')), true)
assert.equal(isUnsupportedBankSetupError(new Error('Missing STRIPE_SECRET_KEY')), false)

console.log('stripe-card.test.ts ok')
