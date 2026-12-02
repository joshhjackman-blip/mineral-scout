import assert from 'node:assert/strict'
import { teamAdminInviteRedirect } from './team-admin-invite'

assert.equal(
  teamAdminInviteRedirect('brad@bostickfamilyint.com', true),
  '/auth?welcome=admin&email=brad%40bostickfamilyint.com',
)
assert.equal(
  teamAdminInviteRedirect('new@broker.com', false),
  '/auth?welcome=admin&email=new%40broker.com&next=/onboard',
)

console.log('team-admin-invite.test.ts ok')
