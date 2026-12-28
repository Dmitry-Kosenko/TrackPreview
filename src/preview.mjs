import {test, rowSelector, primaryControl, rowId, rowControls, trackHref, usable} from './track-row.mjs'

// A row can itself have role="button". Only inspect descendants up to it.
const content = [
  'a', 'button', 'input', 'select', 'textarea', 'label', 'img', 'svg', 'canvas',
  '[role="button"]', '[role="link"]', '[role="menuitem"]', '[role="slider"]',
  '[contenteditable="true"]', '[data-test-id="TRACK_TITLE"]',
  '[data-test-id="TRACK_VERSION"]', '[data-test-id="TRACK_DURATION"]',
  '[data-test-id="TRACK_POSITION"]', '[class*="_playButtonCell__"]',
  '[class*="_dots__"]', primaryControl
].join(',');

function isEmptyArea(el, row) {
  for (let node = el; node !== row; node = node.parentElement) {
    if (!node || node.matches(content)) return false;
    // Bare text (e.g. artist or album) can be rendered without a link.
    for (const child of node.childNodes) {
      if (child.nodeType === 3 && child.textContent.trim()) return false;
    }
  }
  return true;
}


const header = id => test('TRAILER_HEADER') + ' ' + test(id)

// WebHost runs in an isolated world. Only operate controls in the visible client DOM.
export function activate(doc, prefs, snapshot) {
  let active, restoreTimer, disabled = false, forwarding = false, serial = 0
  let removeWarning
  function warnMissing(row, play) {
    removeWarning?.()
    if (prefs().showMissingHint === false) return
    const id = rowId(row)
    const anchor = play || rowControls(row).control
    if (!anchor) return
    const box = doc.createElement('div')
    box.setAttribute('role', 'status')
    box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%)'
    const message = 'У этого трека нет трейлера'
    const tip = doc.createElement('div')
    tip.textContent = message
    tip.style.cssText = 'position:absolute;top:50%;transform:translateY(-50%);width:max-content;max-width:60vw;background:#242427;color:white;border-radius:8px;box-shadow:0 3px 14px #0005;padding:8px 12px;font:500 14px/20px system-ui,sans-serif'
    box.append(tip)

    doc.body.append(box)
    const expires = Date.now() + 1800
    function position() {
      if (Date.now() >= expires || !row.isConnected || rowId(row) !== id || !row.contains(anchor)) {
        removeWarning()
        return
      }
      const {left, top, width, height} = anchor.getBoundingClientRect()
      const x = left + width / 2, y = top + height / 2
      const size = Math.max(26, width, height)
      box.style.width = box.style.height = size + 'px'
      box.style.left = x + 'px'
      box.style.top = y + 'px'
      const flip = x + size/2 + 12 + tip.offsetWidth > doc.documentElement.clientWidth
      tip.style.left = flip ? 'auto' : 'calc(100% + 8px)'
      tip.style.right = flip ? 'calc(100% + 8px)' : 'auto'
    }
    const timer = setInterval(position, 60)
    removeWarning = () => {
      clearInterval(timer)
      box.remove()
      removeWarning = undefined
    }
    position()
  }
  const dialog = () => doc.querySelector(test('TRAILER_MODAL'))
  const bar = id => doc.querySelector(test('PLAYERBAR_DESKTOP') + ' ' + test(id))
  function press(button) {
    if (!usable(button) || disabled) return
    forwarding = true
    try { button.click() } finally { forwarding = false }
  }
  function clear() {
    serial++
    clearInterval(restoreTimer)
    if (active) clearInterval(active.timer)
    active = undefined
  }
  function dispose() {
    disabled = true
    removeWarning?.()
    clear()
  }
  function full(row) {
    const {play} = rowControls(row)
    if (!usable(play)) return
    clear()
    // A full track supersedes the preview. The client closes the card on main playback.
    press(play)
  }
  async function restore(origin, token) {
    if (!origin || !prefs().resumeAfter) return
    const now = await snapshot()
    if (!disabled && serial === token && !active && !dialog() &&
        now?.status === 'paused' && now.track?.id === origin) press(bar('PLAY_BUTTON'))
  }
  function watch(session) {
    if (active !== session) return
    const modal = dialog()
    if (!modal) {
      if (session.seen || Date.now() > session.deadline) clear()
      return
    }
    session.seen = true
    const id = trackHref(modal.querySelector(test('TRAILER_ENTITY_TITLE')))
    if (id && id !== session.id) {
      if (session.started || Date.now() > session.deadline) clear()
      return
    }
    if (modal.querySelector(header('PAUSE_BUTTON'))) {
      session.started = true
      session.stoppedAt = 0
      return
    }
    if (!session.started) {
      if (Date.now() > session.deadline) clear()
      return
    }
    if (!modal.querySelector(header('PLAY_BUTTON')) || session.manual) return
    // The built-in trailer rewinds to paused when it ends. Allow short buffering gaps.
    session.stoppedAt ||= Date.now()
    if (Date.now() - session.stoppedAt < 350) return
    const close = modal.querySelector(test('TRAILER_CLOSE_BUTTON'))
    clear()
    if (!usable(close)) return
    press(close)
    const token = serial
    restoreTimer = setInterval(() => {
      if (disabled || token !== serial || !dialog() || Date.now() - session.stoppedAt > 2000) {
        clearInterval(restoreTimer)
        if (!disabled && token === serial) restore(session.origin, token).catch(report)
      }
    }, 100)
  }
  function report(error) { console.warn('[Track Preview]', error?.message ?? 'Player unavailable') }
  async function preview(row, button) {
    const id = rowId(row)
    if (active?.id === id && dialog()) return
    const token = ++serial
    const previous = active
    const before = previous ? null : await snapshot().catch(report)
    if (disabled || serial !== token || !row.isConnected || rowId(row) !== id || !row.contains(button)) return
    const origin = previous ? previous.origin : (before?.isPlaying ? before.track?.id : undefined)
    clear()
    if (origin && !previous && !prefs().resumeAfter) {
      press(bar('PAUSE_BUTTON'))
      // Allow the native pause action to settle before the card records main playback.
      const pauseToken = serial
      await snapshot().catch(report)
      if (disabled || serial !== pauseToken || rowId(row) !== id || !row.isConnected) return
    }
    const session = { id, origin, deadline: Date.now() + 15000 }
    active = session
    session.timer = setInterval(() => watch(session), 120)
    press(button)
  }
  function click(event) {
    if (disabled || forwarding || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return
    const el = event.target
    if (!el?.closest) return
    if (el.closest(test('TRAILER_MODAL'))) {
      if (active && el.closest(test('PAUSE_BUTTON'))) active.manual = true
      if (active && el.closest(test('PLAY_BUTTON'))) active.manual = false
      if (el.closest(test('TRAILER_CLOSE_BUTTON') + ',' + test('TRAILER_LISTEN_FULL_VERSION_BUTTON'))) clear()
      return
    }
    const row = el.closest(rowSelector)
    if (!row || !rowId(row)) return
    const {play, pause, trailer} = rowControls(row)
    if (!usable(play) && !usable(pause)) return
    const cover = usable(play) && play.contains(el)
    if (!cover && !isEmptyArea(el, row)) return
    const action = cover ? prefs().coverAction : prefs().blankAction
    if (action === 'native') return
    if (action === 'preview' && !usable(trailer)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      warnMissing(row, play)
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.detail > 1 && active?.id === rowId(row) && action === 'preview') return
    removeWarning?.()
    if (action === 'full') full(row)
    else if (trailer) preview(row, trailer).catch(report)
  }
  return {click, dispose}
}
