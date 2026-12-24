# Dom's Calendar

A shared calendar at <https://domcampese.github.io/doms-calendar/>. Friends
sign in with the viewing password, see what is planned and suggest plans. The
admin password opens the same page with editing and a list of proposals.

| Part | Where it runs | Code |
|---|---|---|
| Site (Vite, Preact) | GitHub Pages | `src/` |
| API | Cloudflare Worker | `worker/` |
| Data | Cloudflare D1 | `migrations/` |
| Emails | Resend | `worker/email.ts` |

The page at `/about/` explains the calendar and needs no password. The
calendar's **Share** button sends its link.

`shared/` holds the date, overlap and validation rules both sides use.

Every push to `main` tests and deploys. To change a password, change its
secret and run the **Deploy** workflow again. Everyone who used the old one is
signed out.

## Rules

- **A busy event's details stay on the server.** The Worker blanks the title,
  type, people, place and notes before answering a friend (`hideDetails`).
- **Dates and times have no time zone.** They are the local time where the
  event happens.
- **An event that ends by 6am is drawn on the evening before.** It does not
  count as overlapping an all-day plan on the morning it ends.
- **Ten wrong passwords in 15 minutes block an address.** Each address can
  send ten proposals an hour.
- **Resend's shared sender delivers only to the Resend account's own
  address.** Proposal emails use it, so `NOTIFY_EMAIL` must be that address.
- **Friends can leave an email address once the `EMAIL_FROM` secret is set.**
  It is a sender on a domain verified in Resend. They get one email with
  the answer, and with the reason if one was given for declining. The address
  is deleted when the proposal is answered. The list of sent emails holds
  their name instead.
- **A failed email does not lose the proposal.** It stays in the admin list,
  and **Emails** in the admin view shows the failure.

## Running it locally

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev:api   # in one terminal
npm run dev       # in another
```

The local passwords are in `.dev.vars`. `npm run check` checks types and
`npm test` runs the tests.
