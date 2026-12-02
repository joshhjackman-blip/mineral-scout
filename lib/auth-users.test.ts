import assert from 'node:assert/strict'
import {
  AUTH_LIST_PAGE_SIZE,
  DEFAULT_APP_URL,
  appBaseUrl,
  emailFromAuthUser,
  fallbackUserLabel,
  listAuthUsers,
  resolveAuthEmails,
} from './auth-users'

const previous = process.env.NEXT_PUBLIC_APP_URL
delete process.env.NEXT_PUBLIC_APP_URL
assert.equal(appBaseUrl(), DEFAULT_APP_URL)

process.env.NEXT_PUBLIC_APP_URL = 'https://getmineralmap.com/'
assert.equal(appBaseUrl(), 'https://getmineralmap.com')

if (previous === undefined) delete process.env.NEXT_PUBLIC_APP_URL
else process.env.NEXT_PUBLIC_APP_URL = previous

assert.equal(
  emailFromAuthUser({ id: '1', email: 'Jordan@GreatPlainsInterests.com' }),
  'jordan@greatplainsinterests.com',
)
assert.equal(
  emailFromAuthUser({
    id: '2',
    email: '',
    user_metadata: { email: 'brad@bostickfamilyint.com' },
  }),
  'brad@bostickfamilyint.com',
)
assert.equal(
  emailFromAuthUser({
    id: '3',
    identities: [{ identity_data: { email: 'mtfminerals@gmail.com' } }],
  }),
  'mtfminerals@gmail.com',
)
assert.equal(emailFromAuthUser({ id: '4', email: null }), '')
assert.equal(fallbackUserLabel('2a99f151-bef3-4f18-9e8e-f24e921e2a18'), 'user 2a99f151')

function pageOf(start: number, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `id-${start + i}`,
    email: `user${start + i}@example.com`,
  }))
}

async function runAsync() {
  const listedPages = [pageOf(0, AUTH_LIST_PAGE_SIZE), pageOf(AUTH_LIST_PAGE_SIZE, 3)]
  let listCalls = 0
  const listingClient = {
    auth: {
      admin: {
        listUsers: async ({ page, perPage }: { page: number; perPage: number }) => {
          listCalls += 1
          assert.equal(perPage, AUTH_LIST_PAGE_SIZE)
          return { data: { users: listedPages[page - 1] ?? [] }, error: null }
        },
      },
    },
  }

  const listed = await listAuthUsers(listingClient as never)
  assert.equal(listed.length, AUTH_LIST_PAGE_SIZE + 3)
  assert.equal(listCalls, 2)
  assert.equal(listed[AUTH_LIST_PAGE_SIZE].email, 'user50@example.com')

  const resolveClient = {
    auth: {
      admin: {
        getUserById: async (id: string) => {
          if (id === 'missing-in-list') {
            return {
              data: { user: { id, email: 'brad@bostickfamilyint.com' } },
              error: null,
            }
          }
          return { data: { user: null }, error: { message: 'not found' } }
        },
      },
    },
  }

  const emails = await resolveAuthEmails(
    resolveClient as never,
    ['listed', 'missing-in-list', 'gone'],
    [{ id: 'listed', email: 'jordan@greatplainsinterests.com' }],
  )
  assert.equal(emails.get('listed'), 'jordan@greatplainsinterests.com')
  assert.equal(emails.get('missing-in-list'), 'brad@bostickfamilyint.com')
  assert.equal(emails.has('gone'), false)
}

runAsync()
  .then(() => {
    console.log('auth-users.test.ts ok')
  })
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
