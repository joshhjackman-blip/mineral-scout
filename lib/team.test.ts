import assert from 'node:assert/strict'
import {
  canInviteTeammates,
  inviteSeatCapacity,
  resolveTeamRole,
  seatsNeededForInvite,
} from './team'

assert.equal(canInviteTeammates('team_member'), false)
assert.equal(canInviteTeammates('unprovisioned'), true)
assert.equal(canInviteTeammates('team_admin'), true)
assert.equal(canInviteTeammates('platform_admin'), true)
assert.equal(canInviteTeammates('platform_owner'), true)

assert.equal(inviteSeatCapacity(4), 3)
assert.equal(inviteSeatCapacity(1), 0)

assert.equal(
  seatsNeededForInvite({ currentSeatCount: 0, currentMemberCount: 0, alreadyOnTeam: false }),
  2,
)
assert.equal(
  seatsNeededForInvite({ currentSeatCount: 4, currentMemberCount: 1, alreadyOnTeam: false }),
  4,
)
assert.equal(
  seatsNeededForInvite({ currentSeatCount: 2, currentMemberCount: 3, alreadyOnTeam: false }),
  5,
)
assert.equal(
  seatsNeededForInvite({ currentSeatCount: 5, currentMemberCount: 3, alreadyOnTeam: true }),
  5,
)

assert.equal(
  resolveTeamRole({
    metadata: {},
    email: 'broker@example.com',
    subscription: null,
  }),
  'unprovisioned',
)
assert.equal(
  resolveTeamRole({
    metadata: { team_role: 'admin' },
    email: 'broker@example.com',
    subscription: { status: 'active', seat_count: 5, team_owner_id: null },
  }),
  'team_admin',
)

console.log('team.test.ts ok')
