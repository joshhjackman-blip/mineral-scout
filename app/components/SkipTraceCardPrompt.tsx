'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { CreditCard } from 'lucide-react'
import { shouldPromptSkipTracePayment } from '@/lib/skip-trace-gate'

const HIDDEN_PREFIXES = [
  '/landing',
  '/auth',
  '/pricing',
  '/demo',
  '/book-demo',
  '/get-started',
  '/onboard',
  '/legal',
]

const DISMISS_KEY = 'mm-skip-trace-card-prompt'

type BillingInfo = {
  skip_trace_waived?: boolean
  stripe_configured?: boolean
  can_manage_card?: boolean
  has_card?: boolean
}

function wasDismissedThisSession(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

function dismissForSession() {
  try {
    window.sessionStorage.setItem(DISMISS_KEY, '1')
  } catch {
    // ignore
  }
}

export default function SkipTraceCardPrompt() {
  const pathname = usePathname() || '/'
  const hidden = HIDDEN_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
  const [billing, setBilling] = useState<BillingInfo | null>(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (hidden || wasDismissedThisSession()) {
      setOpen(false)
      return
    }
    try {
      const res = await fetch('/api/account/billing', { cache: 'no-store' })
      if (res.status === 401) {
        setOpen(false)
        return
      }
      if (!res.ok) return
      const json = (await res.json()) as { data?: BillingInfo }
      const data = json.data ?? {}
      setBilling(data)
      setOpen(
        shouldPromptSkipTracePayment({
          stripeConfigured: data.stripe_configured,
          waived: data.skip_trace_waived,
          canManageCard: data.can_manage_card,
          hasCard: data.has_card,
        }),
      )
    } catch {
      // Non-fatal — skip-trace API still 402s without a payment method.
    }
  }, [hidden])

  useEffect(() => {
    void load()
  }, [load])

  const addPaymentMethod = async () => {
    setLoading(true)
    setError(null)
    try {
      const returnPath = `${pathname}${typeof window !== 'undefined' ? window.location.search : ''}`
      const res = await fetch('/api/billing/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ return_path: returnPath || '/' }),
      })
      const json = (await res.json()) as { error?: string; data?: { url?: string | null } }
      if (!res.ok || !json.data?.url) {
        throw new Error(json.error || 'Could not start payment setup')
      }
      window.location.href = json.data.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start payment setup')
      setLoading(false)
    }
  }

  const continueWithout = () => {
    dismissForSession()
    setOpen(false)
  }

  if (hidden || !open || !billing) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 4200,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="skip-trace-card-title"
        style={{
          width: '100%',
          maxWidth: 440,
          background: '#ffffff',
          color: '#0f172a',
          border: '1px solid #e5e7eb',
          borderRadius: 12,
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.25)',
          padding: 24,
          fontFamily: 'Geist, Inter, system-ui, sans-serif',
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: '#d97706',
            letterSpacing: 0.4,
            marginBottom: 8,
          }}
        >
          SKIP-TRACING
        </div>
        <h2
          id="skip-trace-card-title"
          style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px' }}
        >
          Add a payment method to skip-trace
        </h2>
        <p style={{ fontSize: 14, lineHeight: 1.55, color: '#475569', margin: '0 0 16px' }}>
          Skip-tracing is how Mineral Map charges. There is no monthly fee. Add a card or
          bank account so we can bill $1 per phone hit at month end. You can keep using the
          map without it — skip-tracing stays locked until a payment method is on file.
        </p>
        {error ? (
          <p style={{ fontSize: 13, color: '#b91c1c', margin: '0 0 12px' }}>{error}</p>
        ) : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={continueWithout}
            style={{
              border: 'none',
              background: 'none',
              color: '#6b7280',
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              padding: '8px 12px',
            }}
          >
            Continue without skip-tracing
          </button>
          <button
            type="button"
            onClick={() => {
              void addPaymentMethod()
            }}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              border: 'none',
              background: '#f59e0b',
              color: '#ffffff',
              fontSize: 14,
              fontWeight: 600,
              cursor: loading ? 'wait' : 'pointer',
              padding: '8px 14px',
              borderRadius: 8,
              opacity: loading ? 0.6 : 1,
            }}
          >
            <CreditCard size={14} />
            {loading ? 'Opening Stripe…' : 'Add card or bank account'}
          </button>
        </div>
      </div>
    </div>
  )
}
