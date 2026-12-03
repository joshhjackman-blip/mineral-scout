import { isSkipTraceCompedTeam } from '@/lib/team'

export type TeamWorkspaceRow = {
  owner_email: string
  seat_count: number
  member_count: number
  skip_traces: number
  call_clicks: number
  wrong_numbers?: number
  members?: Array<unknown>
}

/**
 * Owner / admin "every team" tables were listing every grandfathered
 * subscription (seat_count >= 1, no team_owner_id) as a workspace. Solo
 * leftover accounts with no members and no activity this month are not
 * customer teams.
 */
export function isVisibleTeamWorkspace(team: TeamWorkspaceRow): boolean {
  if (isSkipTraceCompedTeam(team.owner_email)) return true
  if (Number(team.seat_count) > 1) return true
  if (Number(team.member_count) > 0) return true
  if ((team.members?.length ?? 0) > 1) return true
  if (Number(team.skip_traces) > 0) return true
  if (Number(team.call_clicks) > 0) return true
  if (Number(team.wrong_numbers) > 0) return true
  return false
}

export function skipStatsForPerson<T>(
  person: { userId: string | null; email: string },
  skipByUser: Map<string, T>,
  skipByEmail: Map<string, string>,
): T | undefined {
  const uid = String(person.userId ?? '').trim()
  if (uid && skipByUser.has(uid)) return skipByUser.get(uid)
  const email = person.email.toLowerCase().trim()
  const mappedId = email ? skipByEmail.get(email) : undefined
  if (mappedId && skipByUser.has(mappedId)) return skipByUser.get(mappedId)
  return undefined
}
