# Dom's Calendar

A shared calendar at <https://calendar.domcampese.com/>. Friends
sign in with the viewing password, see what is planned and suggest plans. The
admin password opens the same page with editing and a list of proposals.

| Part | Where it runs | Code |
|---|---|---|
| Site (Vite, Preact) | GitHub Pages | `src/` |
| API (Hono) | Cloudflare Worker | `worker/` |
| Data | Cloudflare D1 | `migrations/` |
| Emails | Resend | `worker/email.ts` |

The page at `/about/` explains the calendar and needs no password. The
calendar's **Share** button sends its link. **Share** on a plan sends a link that
opens that plan after the password. Private plans don't have it.

To count something new, add it to `shared/analytics.ts` and call `track` from
`src/track.ts`. The analytics page then has a section for it.

`shared/` holds the date, overlap and validation rules both sides use.

Every push to `main` tests and deploys. To change a password, change its
secret and run the **Deploy** workflow again. Everyone who used the old one is
signed out. `JWT_SECRET` signs the sessions. Replacing it with other random text
signs out everyone.

An open page reloads itself when a new version is deployed, unless someone is
using it (`src/autoUpdate.ts`, the same file as in doms-chores). The bottom of the
page shows the version in `package.json`.

Phones answer the main buttons with a tick (`src/haptic.ts`, the same file as in
doms-chores). On an iPhone this uses a side effect of Safari's switch, so an iOS update
can stop it. The buttons work the same without it.

## Rules

- **A private event's details stay on the server.** Friends see it as "Busy",
  and the code calls it `busy`. The Worker blanks the title, type, people,
  place, notes and who suggested it before answering a friend (`hideDetails`).
- **Dates and times have no time zone.** They are the local time where the
  event happens.
- **An event that ends by 6am is drawn on the evening before.** It does not
  count as overlapping an all-day plan on the morning it ends.
- **Ten wrong passwords in 15 minutes block an address.** Each address can
  send ten proposals and ten ideas an hour.
- **Resend's shared sender delivers only to the Resend account's own
  address.** Proposal emails use it, so `NOTIFY_EMAIL` must be that address.
- **Friends can leave an email address once the `EMAIL_FROM` secret is set.**
  It is a sender on a domain verified in Resend. They get one email with
  the answer, and with the reason if one was given for declining. The address
  is deleted when the proposal is answered.
- **Resolving an idea for the calendar deletes it.** Friends can send one, with
  their name, after a proposal. Only the admin can read them.
- **Each browser has one vote on a plan, with no name.** The number is likes minus
  dislikes, so it can go below zero. Each browser makes up a random id for its
  votes. Private plans take none.
- **Page views and actions have no names.** They are counted by the same random id as votes.
  The same page within half an hour counts once. Common actions, such as opening
  or liking a plan, are counted the same way, without saying which plan. The
  admin's are not counted, and all of it is deleted after a year. Only the admin can read `/analytics/`.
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
