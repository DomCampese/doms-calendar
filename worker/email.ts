import {
  describeWhen,
  overlaps,
  type CalendarEvent,
  type EventDetails,
  type EventInput,
} from '../shared/events'

interface Email {
  from: string
  to: string
  subject: string
  text: string
}

// Resend's shared sender. It only delivers to the Resend account's own address.
const SHARED_SENDER = 'onboarding@resend.dev'

export const canEmailFriends = (env: Env) => Boolean(env.EMAIL_FROM)

const NO_REPLIES = 'Replies to this email go nowhere. Message Dom instead.'

export function acceptedEmail(env: Env, to: string, event: EventInput): Email {
  const details = [
    `When: ${describeWhen(event)}`,
    event.place && !event.busy && `Where: ${event.place}`,
    event.busy && 'It shows on the calendar as "Busy", with no details.',
    event.tentative && 'It is tentative, so check with Dom before you book anything.',
  ]
  const text = [
    `Dom accepted your plan: ${event.title}.`,
    details.filter(Boolean).join('\n'),
    `See the calendar: ${env.SITE_URL}`,
    NO_REPLIES,
  ].join('\n\n')
  return { from: env.EMAIL_FROM, to, subject: `Dom accepted: ${event.title}`, text }
}

export function declinedEmail(env: Env, to: string, plan: EventDetails, reason: string): Email {
  const text = [
    `Dom declined your plan: ${plan.title}.`,
    `When: ${describeWhen(plan)}`,
    reason && `Reason: ${reason}`,
    `Pick another date and suggest it again: ${env.SITE_URL}`,
    NO_REPLIES,
  ]
    .filter(Boolean)
    .join('\n\n')
  return { from: env.EMAIL_FROM, to, subject: `Dom declined: ${plan.title}`, text }
}

export function proposalEmail(
  env: Env,
  proposer: string,
  proposal: EventInput,
  events: CalendarEvent[],
): Email {
  const clashes = events.filter((event) => overlaps(event, proposal))
  const details = [
    `When: ${describeWhen(proposal)}`,
    proposal.people && `With: ${proposal.people}`,
    proposal.place && `Where: ${proposal.place}`,
    proposal.notes && `Note: ${proposal.notes}`,
    proposal.tentative && 'It is tentative.',
    proposal.busy && 'Private: they asked for it to show as "Busy".',
  ]
  const overlap = clashes.length
    ? ['It overlaps:', ...clashes.map((event) => `- ${event.title} (${describeWhen(event)})`)]
    : ['It does not overlap anything on your calendar.']
  const text = [
    `${proposer} proposed "${proposal.title}".`,
    details.filter(Boolean).join('\n'),
    overlap.join('\n'),
    `Approve or decline it: ${env.SITE_URL}#proposals`,
  ].join('\n\n')
  return {
    from: SHARED_SENDER,
    to: env.NOTIFY_EMAIL,
    subject: `${proposer} proposed: ${proposal.title}`,
    text,
  }
}

/** Returns what went wrong, or null if Resend took the email. */
async function deliver(env: Env, { from, to, subject, text }: Email) {
  if (!env.RESEND_API_KEY || !to) return 'Email is not set up.'
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `Dom's Calendar <${from}>`,
        to: [to],
        subject,
        text,
      }),
    })
    // Resend can quote the address, which must not reach the logs.
    return response.ok ? null : `Resend said: ${(await response.text()).replaceAll(to, '(address)').slice(0, 500)}`
  } catch (error) {
    return `Could not reach Resend. ${String(error)}`
  }
}

export async function sendEmail(env: Env, email: Email) {
  const error = await deliver(env, email)
  if (error) console.error(JSON.stringify({ message: 'email failed', error }))
}
