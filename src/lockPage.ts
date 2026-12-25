/**
 * Holds the page still behind a dialog. Returns a function that puts it back.
 * iOS can scroll a page that only has overflow: hidden, so the body is pinned instead.
 */
export function lockPage() {
  const { style } = document.body
  const top = scrollY
  style.position = 'fixed'
  style.inset = `${-top}px 0 auto`

  // iOS can leave the dialog shifted after the keyboard closes or a foldable opens.
  // While the keyboard is up the shift is wanted: it keeps the field in view.
  const settle = () => {
    const { height, scale } = visualViewport!
    const keyboardIsUp = height * scale < innerHeight * 0.8
    if (!keyboardIsUp && scale <= 1.01) scrollTo(0, 0)
  }
  visualViewport?.addEventListener('resize', settle)

  return () => {
    visualViewport?.removeEventListener('resize', settle)
    style.position = ''
    style.inset = ''
    scrollTo(0, top)
  }
}
