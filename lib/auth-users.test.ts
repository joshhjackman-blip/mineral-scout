import assert from 'node:assert/strict'
import { DEFAULT_APP_URL, appBaseUrl } from './auth-users'

const previous = process.env.NEXT_PUBLIC_APP_URL
delete process.env.NEXT_PUBLIC_APP_URL
assert.equal(appBaseUrl(), DEFAULT_APP_URL)

process.env.NEXT_PUBLIC_APP_URL = 'https://getmineralmap.com/'
assert.equal(appBaseUrl(), 'https://getmineralmap.com')

if (previous === undefined) delete process.env.NEXT_PUBLIC_APP_URL
else process.env.NEXT_PUBLIC_APP_URL = previous

console.log('auth-users.test.ts ok')
