import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          ADMIN_PASSWORD: 'test-admin',
          VIEW_PASSWORD: 'test-view',
          JWT_SECRET: 'test-secret',
          RESEND_API_KEY: 'test-key',
          NOTIFY_EMAIL: 'dom@example.com',
          EMAIL_FROM: 'calendar@example.com',
          TEST_MIGRATIONS: await readD1Migrations('./migrations'),
        },
      },
    })),
  ],
})
