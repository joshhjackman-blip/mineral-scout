import type { SupabaseClient, User } from '@supabase/supabase-js'

/**
 * GoTrue's default page size is 50. Asking for 1000 and stopping when
 * `batch.length < 1000` silently drops everyone after the first page if
 * the server caps the page (or ignores per_page). Always page at 50.
 */
export const AUTH_LIST_PAGE_SIZE = 50
const AUTH_LIST_MAX_PAGES = 200
const RESOLVE_EMAIL_MAX_LOOKUPS = 200

export type AuthEmailUser = {
  id: string
  email?: string | null
  user_metadata?: Record<string, unknown> | null
  identities?: Array<{ identity_data?: Record<string, unknown> | null }> | null
}

export function emailFromAuthUser(user: AuthEmailUser | null | undefined): string {
  if (!user) return ''
  const identityEmails = (user.identities ?? []).map(
    (identity) => identity.identity_data?.email,
  )
  const candidates = [
    user.email,
    user.user_metadata?.email,
    user.user_metadata?.invite_email,
    ...identityEmails,
  ]
  for (const raw of candidates) {
    const email = String(raw ?? '')
      .trim()
      .toLowerCase()
    if (email.includes('@')) return email
  }
  return ''
}

export function fallbackUserLabel(userId: string): string {
  const compact = String(userId ?? '').replace(/-/g, '')
  if (compact.length >= 8) return `user ${compact.slice(0, 8)}`
  return 'Unknown user'
}

export async function listAuthUsers(adminClient: SupabaseClient): Promise<User[]> {
  const users: User[] = []
  let page = 1
  while (page <= AUTH_LIST_MAX_PAGES) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage: AUTH_LIST_PAGE_SIZE,
    })
    if (error) throw error
    const batch = data?.users ?? []
    users.push(...batch)
    if (batch.length < AUTH_LIST_PAGE_SIZE) break
    page += 1
  }
  return users
}

export async function findUserByEmail(
  adminClient: SupabaseClient,
  email: string,
): Promise<User | null> {
  const needle = email.toLowerCase().trim()
  if (!needle) return null
  const users = await listAuthUsers(adminClient)
  return users.find((u) => emailFromAuthUser(u) === needle) ?? null
}

/**
 * Resolve emails for the given user ids. Starts from a listUsers page, then
 * getUserById for anyone still missing — so a truncated auth list cannot
 * label every later team "(unknown)".
 */
export async function resolveAuthEmails(
  adminClient: SupabaseClient,
  ids: string[],
  listed: AuthEmailUser[] = [],
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  for (const user of listed) {
    const email = emailFromAuthUser(user)
    if (email) map.set(user.id, email)
  }
  const missing = Array.from(
    new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean)),
  ).filter((id) => !map.has(id))
  for (const id of missing.slice(0, RESOLVE_EMAIL_MAX_LOOKUPS)) {
    try {
      const { data } = await adminClient.auth.admin.getUserById(id)
      const email = emailFromAuthUser(data?.user as AuthEmailUser | undefined)
      if (email) map.set(id, email)
    } catch {
      // Leave unresolved; caller uses fallbackUserLabel.
    }
  }
  return map
}

export const DEFAULT_APP_URL = 'https://getmineralmap.com'

export function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '') || DEFAULT_APP_URL
}
