import { hapticTrigger } from 'ios-haptics'

const TICK_MS = 12
const SUCCESS_MS = [15, 70, 30]

/**
 * Refs for buttons that a phone should answer with a tick. Safari cannot vibrate, so on an iPhone
 * the tap also flips a hidden switch, which ticks. That keeps a submit button from submitting,
 * so use these only on buttons with an onClick.
 */
const answerWith = (pattern: VibratePattern) => (button: HTMLElement | null) => {
  if (!button) return
  hapticTrigger(button)
  button.addEventListener('click', () => navigator.vibrate?.(pattern))
}

export const tick = answerWith(TICK_MS)
export const success = answerWith(SUCCESS_MS)
