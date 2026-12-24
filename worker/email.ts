import {
  describeWhen,
  overlaps,
  type CalendarEvent,
  type EventDetails,
} from '../shared/events'

export function proposalEmail(
  proposer: string,
  proposal: EventDetails,
  events: CalendarEvent[],
  siteUrl: string,
) {
  const clashes = events.filter((event) => overlaps(event, proposal))
  const text = [
    `${proposer} proposed "${proposal.title}".`,
    '',
    `When: ${describeWhen(proposal)}`,
    proposal.people && `With: ${proposal.people}`,
    proposal.place && `Where: ${proposal.place}`,
    proposal.notes && `Note: ${proposal.notes}`,
    '',
    clashes.length ? 'It overlaps:' : 'It does not overlap anything on your calendar.',
    ...clashes.map((event) => `- ${event.title} (${describeWhen(event)})`),
    '',
    `Approve or decline it: ${siteUrl}#proposals`,
  ]
    .filter((line, i, lines) => line !== '' || lines[i - 1] !== '')
    .join('\n')
  return { subject: `${proposer} proposed: ${proposal.title}`, text }
}

export async function sendEmail(env: Env, message: { subject: string; text: string }) {
  if (!env.RESEND_API_KEY || !env.NOTIFY_EMAIL) {
    console.warn(JSON.stringify({ message: 'proposal email skipped: email is not configured' }))
    return
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // Resend's shared sender. It only delivers to the Resend account's own address.
        from: "Dom's Calendar <onboarding@resend.dev>",
        to: [env.NOTIFY_EMAIL],
        ...message,
      }),
    })
    if (!response.ok) {
      console.error(
        JSON.stringify({ message: 'proposal email failed', status: response.status, body: await response.text() }),
      )
    }
  } catch (error) {
    console.error(JSON.stringify({ message: 'proposal email failed', error: String(error) }))
  }
}
