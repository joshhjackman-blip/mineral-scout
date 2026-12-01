/**
 * Access roles (highest → lowest):
 *
 * - platform_owner  → Mineral Map software owner (management@ + partners).
 *                     /owner = portfolio of EVERY team’s activity/$.
 *                     /admin = ops (provision, admins, flagged deeds).
 * - platform_admin  → Staff with /admin access (granted by owner via is_admin).
 * - team_admin      → Customer workspace manager.
 *                     /team = that team’s activity/$ only; invites on /account.
 * - team_member     → Invited seat; map/CRM only — never /admin, /owner, or /team.
 */

export type TeamRole =
  | 'platform_owner'
  | 'platform_admin'
  | 'team_admin'
  | 'team_member'
  | 'unprovisioned'

/**
 * Owner account(s) — admin of admins.
 * Always treated as platform owner + platform admin.
 * Partners share the /owner portfolio; customer teams they also run
 * still appear in team billing tables (see PLATFORM_INTERNAL_EMAILS).
 */
export const PLATFORM_OWNER_EMAILS = [
  'management@mineralmapllc.com',
  'jordan@greatplainsinterestsllc.com',
  'jordan@greatplainsinterests.com',
] as const

/** Mineral Map operator account — hide from customer team / billing tables. */
export const PLATFORM_INTERNAL_EMAILS = [
  'management@mineralmapllc.com',
] as const

/** Extra staff emails that are always platform admin (optional hardcodes). */
export const PLATFORM_ADMIN_EMAILS = [
  ...PLATFORM_OWNER_EMAILS,
] as const

/**
 * Jordan's Great Plains workspace owner emails. Prefer the .com account
 * when attaching members. Both inherit skip-trace waiver as team admins.
 */
export const GREAT_PLAINS_OWNER_EMAILS = [
  'jordan@greatplainsinterests.com',
  'jordan@greatplainsinterestsllc.com',
] as const

/**
 * People who belong on Jordan's Great Plains team even if they signed up
 * on their own. They get the same skip-trace waiver as anyone he invites.
 */
export const GREAT_PLAINS_MEMBER_EMAILS = [
  'mtfminerals@gmail.com',
] as const

export function normalizeEmail(email: string | null | undefined): string {
  return String(email ?? '').toLowerCase().trim()
}

export function isPlatformOwner(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email)
  return (PLATFORM_OWNER_EMAILS as readonly string[]).includes(normalized)
}

export function isPlatformInternalEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email)
  return (PLATFORM_INTERNAL_EMAILS as readonly string[]).includes(normalized)
}

/**
 * Skip-trace is complimentary only for Mineral Map (management@) and
 * Jordan's Great Plains workspace — including members invited under those
 * team admins. Everyone else is billed $1 per phone hit.
 */
export function isSkipTraceCompedTeam(email: string | null | undefined): boolean {
  return isPlatformOwner(email)
}

export function isGreatPlainsOwner(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email)
  return (GREAT_PLAINS_OWNER_EMAILS as readonly string[]).includes(normalized)
}

export function isGreatPlainsMember(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email)
  return (GREAT_PLAINS_MEMBER_EMAILS as readonly string[]).includes(normalized)
}

export function isAllowlistedPlatformAdmin(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email)
  return (PLATFORM_ADMIN_EMAILS as readonly string[]).includes(normalized)
}

/** True for owner OR staff admin (metadata.is_admin OR allowlist). */
export function isPlatformAdmin(
  metadata: Record<string, unknown> | null | undefined,
  email?: string | null,
): boolean {
  if (isPlatformOwner(email)) return true
  if (Boolean(metadata?.is_admin)) return true
  return isAllowlistedPlatformAdmin(email)
}

export function getTeamOwnerId(
  metadata: Record<string, unknown> | null | undefined,
  subscriptionTeamOwnerId?: string | null,
): string | null {
  const fromMeta = String(metadata?.team_owner_id ?? '').trim()
  if (fromMeta) return fromMeta
  const fromSub = String(subscriptionTeamOwnerId ?? '').trim()
  return fromSub || null
}

export function resolveTeamRole(input: {
  metadata?: Record<string, unknown> | null
  email?: string | null
  subscription?: {
    status?: string | null
    seat_count?: number | null
    team_owner_id?: string | null
  } | null
}): TeamRole {
  if (isPlatformOwner(input.email)) return 'platform_owner'
  if (isPlatformAdmin(input.metadata, input.email)) return 'platform_admin'

  const ownerId = getTeamOwnerId(input.metadata, input.subscription?.team_owner_id)
  if (ownerId) return 'team_member'

  const seats = Number(input.subscription?.seat_count ?? 0)
  const status = String(input.subscription?.status ?? '').toLowerCase()
  if (status === 'active' && seats >= 1) return 'team_admin'

  return 'unprovisioned'
}

export function roleLabel(role: TeamRole): string {
  switch (role) {
    case 'platform_owner':
      return 'Owner'
    case 'platform_admin':
      return 'Admin'
    case 'team_admin':
      return 'Team admin'
    case 'team_member':
      return 'Team member'
    default:
      return 'User'
  }
}

/** Seats available for invites (total seats minus the admin's own seat). */
export function inviteSeatCapacity(seatCount: number | null | undefined): number {
  const seats = Math.max(0, Number(seatCount ?? 0))
  return Math.max(0, seats - 1)
}

/** Team members cannot invite; workspace owners (including first-time users) can. */
export function canInviteTeammates(role: TeamRole): boolean {
  return role !== 'team_member'
}

/** Admin seat + current members + this invite, never below 2. */
export function seatsNeededForInvite(input: {
  currentSeatCount?: number | null
  currentMemberCount: number
  alreadyOnTeam: boolean
}): number {
  const membersAfter =
    Math.max(0, input.currentMemberCount) + (input.alreadyOnTeam ? 0 : 1)
  const needed = 1 + membersAfter
  return Math.max(2, needed, Math.max(0, Number(input.currentSeatCount ?? 0)))
}
