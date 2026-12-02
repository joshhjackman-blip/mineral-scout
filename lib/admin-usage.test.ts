import assert from 'node:assert/strict'
import { isVisibleTeamWorkspace, skipStatsForPerson } from './admin-usage'

const ghost = {
  owner_email: 'user abcdef12',
  seat_count: 1,
  member_count: 0,
  skip_traces: 0,
  call_clicks: 0,
  members: [{ email: 'user abcdef12' }],
}
assert.equal(isVisibleTeamWorkspace(ghost), false)

assert.equal(
  isVisibleTeamWorkspace({
    ...ghost,
    owner_email: 'jordan@greatplainsinterests.com',
  }),
  true,
)

assert.equal(
  isVisibleTeamWorkspace({
    ...ghost,
    owner_email: 'brad@bostickfamilyint.com',
    seat_count: 5,
  }),
  true,
)

assert.equal(
  isVisibleTeamWorkspace({
    ...ghost,
    skip_traces: 2,
  }),
  true,
)

assert.equal(
  isVisibleTeamWorkspace({
    ...ghost,
    member_count: 2,
    members: [{ email: 'admin@example.com' }, { email: 'member@example.com' }],
  }),
  true,
)

const skipByUser = new Map([
  ['u-member', { count: 4, storedHits: 4 }],
])
const skipByEmail = new Map([['member@example.com', 'u-member']])
assert.deepEqual(
  skipStatsForPerson(
    { userId: null, email: 'member@example.com' },
    skipByUser,
    skipByEmail,
  ),
  { count: 4, storedHits: 4 },
)
assert.equal(
  skipStatsForPerson({ userId: null, email: 'other@example.com' }, skipByUser, skipByEmail),
  undefined,
)

console.log('admin-usage.test.ts ok')
