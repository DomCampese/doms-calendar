// iOS sets navigator.standalone in a Home Screen app. Without a manifest, display-mode says browser.
if ('standalone' in navigator && navigator.standalone === true) {
  const strip = document.querySelector<HTMLElement>('.top-strip')!
  document.documentElement.classList.add('saved-app')

  // It has to be display: none. iOS keeps painting the colour of a strip that only scrolls away.
  const showWithHeader = () => {
    const header = document.querySelector('#app header')
    strip.hidden = header !== null && header.getBoundingClientRect().bottom <= 0
  }
  addEventListener('scroll', showWithHeader, { passive: true })
}
