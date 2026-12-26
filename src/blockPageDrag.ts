/**
 * Stops a finger from dragging the page behind a dialog. In a Home Screen app, iOS scrolls the page
 * despite overflow: hidden and carries the dialog away with it.
 * It only ignores drags. Moving or pinning the page instead makes a form jump while typing.
 */
export function blockPageDrag(dialog: HTMLDialogElement) {
  let startY = 0
  const onStart = (e: TouchEvent) => {
    startY = e.touches[0].clientY
  }

  const onMove = (e: TouchEvent) => {
    const pinching = e.touches.length > 1
    // Dragging inside the field being typed in moves the cursor or selects text.
    if (pinching || e.target === document.activeElement) return

    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    const { clientX: x, clientY: y } = e.touches[0]
    const outside = e.target === dialog && (x < left || x > right || y < top || y > bottom)
    const { scrollTop, scrollHeight, clientHeight } = dialog
    const nothingAbove = scrollTop <= 0
    const nothingBelow = scrollTop + clientHeight >= scrollHeight - 1
    const pastTheEnd = y > startY ? nothingAbove : nothingBelow
    if ((outside || pastTheEnd) && e.cancelable) e.preventDefault()
  }

  dialog.addEventListener('touchstart', onStart, { passive: true })
  dialog.addEventListener('touchmove', onMove, { passive: false })
  return () => {
    dialog.removeEventListener('touchstart', onStart)
    dialog.removeEventListener('touchmove', onMove)
  }
}
