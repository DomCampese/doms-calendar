// Finds or creates the D1 database, then writes the files `wrangler deploy` needs.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const DATABASE = 'doms-calendar'
const REQUIRED = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'ADMIN_PASSWORD', 'VIEW_PASSWORD', 'JWT_SECRET', 'RESEND_API_KEY', 'NOTIFY_EMAIL']
// EMAIL_FROM is optional. Friends are not offered an email while it is empty.
const WORKER_SECRETS = ['ADMIN_PASSWORD', 'VIEW_PASSWORD', 'JWT_SECRET', 'RESEND_API_KEY', 'NOTIFY_EMAIL', 'EMAIL_FROM']

function fail(message) {
  console.error(`::error::${message}`)
  process.exit(1)
}

const wrangler = (...args) =>
  execFileSync('npx', ['wrangler', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })

const findDatabase = () =>
  JSON.parse(wrangler('d1', 'list', '--json')).find(({ name }) => name === DATABASE)

const missing = REQUIRED.filter((name) => !process.env[name])
if (missing.length) fail(`Add these repository secrets, then run this again: ${missing.join(', ')}`)
if (process.env.ADMIN_PASSWORD === process.env.VIEW_PASSWORD) {
  fail('ADMIN_PASSWORD and VIEW_PASSWORD must be different.')
}
if (process.env.JWT_SECRET.length < 32) fail('JWT_SECRET must be at least 32 random characters.')

let database = findDatabase()
if (!database) {
  wrangler('d1', 'create', DATABASE)
  database = findDatabase()
}

const config = readFileSync('wrangler.jsonc', 'utf8')
writeFileSync(
  'wrangler.deploy.jsonc',
  config.replace('"database_id": "local"', `"database_id": "${database.uuid}"`),
)
writeFileSync(
  'worker-secrets.json',
  JSON.stringify(Object.fromEntries(WORKER_SECRETS.map((name) => [name, process.env[name] ?? '']))),
  { mode: 0o600 },
)
