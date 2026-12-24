# Dom's Calendar

A shared calendar at <https://domcampese.github.io/doms-calendar/>. Friends
sign in with the viewing password, see what is planned and suggest plans. The
admin password opens the same page with editing and a list of proposals.

| Part | Where it runs | Code |
|---|---|---|
| Site (Vite, Preact) | GitHub Pages | `src/` |
| API | Cloudflare Worker | `worker/` |
| Data | Cloudflare D1 | `migrations/` |
| Proposal emails | Resend | `worker/email.ts` |

The page at `/about/` explains the calendar and needs no password. The
calendar's **Share** button sends its link.

`shared/` holds the date, overlap and validation rules both sides use.

## First deployment

1. In Cloudflare, open **Workers & Pages** once so the account gets its
   `workers.dev` address.
2. In Cloudflare, create an API token from the **Edit Cloudflare Workers**
   template and add the permission **Account, D1, Edit**.
3. In this repo, set **Settings, Pages, Source** to **GitHub Actions**.
4. In **Settings, Secrets and variables, Actions**, add these secrets:

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | The token from step 2 |
| `CLOUDFLARE_ACCOUNT_ID` | On the Workers & Pages overview |
| `ADMIN_PASSWORD` | Opens editing. Use a long phrase. |
| `VIEW_PASSWORD` | Opens the calendar for friends |
| `RESEND_API_KEY` | A Resend key with sending access |
| `NOTIFY_EMAIL` | The address of the Resend account |

Every push to `main` then tests and deploys. To change a password, change its
secret and run the **Deploy** workflow again. Everyone who used the old one is
signed out.

## Rules

- **A busy event's details stay on the server.** The Worker blanks the title,
  type, people, place and notes before answering a friend (`hideDetails`).
- **Dates and times have no time zone.** They are the local time where the
  event happens.
- **An event that ends by 6am is drawn on the evening before.**
- **Ten wrong passwords in 15 minutes block an address.** Each address can
  send ten proposals an hour.
- **Resend's shared sender delivers only to the Resend account's own
  address.** Any other `NOTIFY_EMAIL` needs a verified domain and a new `from`
  in `worker/email.ts`.
- **A failed email does not lose the proposal.** It stays in the admin list,
  and the Worker's logs record the failure.

## Running it locally

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev:api   # in one terminal
npm run dev       # in another
```

The local passwords are in `.dev.vars`. `npm run check` checks types and
`npm test` runs the tests.
