// What the pages do besides Clot's own script. Pages change without a full load, so everything here looks at the page
// as it is at that moment, and keeps nothing.

const dialog = (id) => document.getElementById(id)
function open(id) {
  if (!dialog(id)?.open) dialog(id)?.showModal()
}

// `command="show-modal"` works by itself where the browser knows it.
const commands = 'CommandEvent' in window
document.addEventListener('click', (event) => {
  const button = event.target.closest('button[commandfor]')
  if (button && !commands) {
    const target = document.getElementById(button.getAttribute('commandfor'))
    const command = button.getAttribute('command')
    if (command === 'show-modal') target?.showModal()
    else if (command === 'close') target?.close()
    else if (command === '--copy' && target) copy(button, target)
  }
  // A page that opens takes the place of the list it was chosen from.
  if (event.target.closest('dialog a')) event.target.closest('dialog').close()
  // Browsers without `closedby`: a click beside the dialog is one on the dialog itself.
  if (event.target.matches('dialog[open]')) {
    const box = event.target.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) event.target.close()
  }
})

document.addEventListener('keydown', (event) => {
  const typing = event.target.closest('input, textarea, select, [contenteditable]')
  if ((event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) || (event.key === 'k' && (event.metaKey || event.ctrlKey))) {
    event.preventDefault()
    open('search')
    return
  }
  // In the search, the arrows go through what it found, and Enter opens the first.
  const search = event.target.closest('#search')
  if (!search || event.isComposing) return
  const links = [...search.querySelectorAll('.results a')]
  const at = links.indexOf(document.activeElement)
  if (event.key === 'ArrowDown' && links.length) {
    event.preventDefault()
    links[Math.min(at + 1, links.length - 1)].focus()
  } else if (event.key === 'ArrowUp' && at >= 0) {
    event.preventDefault()
    ;(links[at - 1] ?? search.querySelector('input')).focus()
  } else if (event.key === 'Enter' && typing && links.length) {
    event.preventDefault()
    links[0].click()
  }
})

// Copying. `command` events don't bubble.
document.addEventListener('command', (event) => {
  if (event.command === '--copy') copy(event.source, event.target)
}, true)
const timers = new WeakMap()
let last = ''
async function copy(button, target) {
  let ok = true
  try { await navigator.clipboard.writeText(target.innerText.trim()) } catch { ok = false }
  const tip = button.nextElementSibling
  clearTimeout(timers.get(button))
  delete button.dataset.copied
  tip.textContent = ''
  let message = ok ? 'Copied' : 'Not copied'
  // VoiceOver doesn't read the same message twice.
  if (message === last) message += '\u00a0'
  last = message
  if (ok) button.dataset.copied = ''
  requestAnimationFrame(() => { tip.textContent = message })
  timers.set(button, setTimeout(() => { delete button.dataset.copied; tip.textContent = '' }, 2000))
}

// Marks the heading that is being read in the list beside the text.
let waiting = false
function mark() {
  waiting = false
  const links = [...document.querySelectorAll('.toc a')]
  if (!links.length) return
  const line = innerHeight * 0.3
  let now = links[0]
  for (const link of links) {
    const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)))
    if (heading && heading.getBoundingClientRect().top <= line) now = link
  }
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) now = links.at(-1)
  for (const link of links) {
    if (link === now) link.setAttribute('aria-current', 'true')
    else link.removeAttribute('aria-current')
  }
}
function soon() {
  if (!waiting) { waiting = true; requestAnimationFrame(mark) }
}
addEventListener('scroll', soon, { passive: true })
addEventListener('resize', soon)

// Shows the current guide in the long list at the side.
function reveal() {
  const side = document.querySelector('.side')
  const now = side?.querySelector('[aria-current]')
  if (!now) return
  const [a, b] = [side.getBoundingClientRect(), now.getBoundingClientRect()]
  if (b.top < a.top || b.bottom > a.bottom) side.scrollTop += b.top - a.top - a.height / 3
}
let path = location.pathname
new MutationObserver(() => {
  if (location.pathname === path) return
  path = location.pathname
  soon()
  reveal()
}).observe(document.documentElement, { childList: true, subtree: true })
mark()
reveal()
