// The playlist, numbered album rows and search results use different roots and
// primary play controls. Keep the same selectors for interception and styling.
export const test = id => '[data-test-id="' + id + '"]'
export const rowSelector = ':is([data-pulsesync-track-id],[class*="CommonTrack_root__"],' + test('TRACK_ALBUM') + ',' + test('SEARCH_TRACK_CARD') + ')'
export const titleSelector = test('TRACK_TITLE')
export const primaryControl = ':is(' + [
  test('PLAY_BUTTON_WITH_COVER'), test('PLAY_BUTTON_WITH_POSITION'),
  '[class*="PlayButtonWithCover_root__"]', '[class*="PlayButtonWithPosition_root__"]'
].join(',') + ')'
export const playSelector = ':is(' + [
  test('PLAY_BUTTON'), 'button[class*="PlayButtonWithCover_playButton__"]',
  'button[class*="PlayButtonWithPosition_playButton__"]'
].join(',') + '):not(' + test('PAUSE_BUTTON') + ')'
export const pauseSelector = test('PAUSE_BUTTON')
export const trailerSelector = test('TRAILER_BUTTON')
export const usable = button => button && !button.disabled && button.getAttribute('aria-disabled') !== 'true'

function own(row, element) {
  return element?.closest(rowSelector) === row
}

function only(items) {
  return items.length === 1 ? items[0] : undefined
}

function inside(row, root, selector) {
  const items = [...root.querySelectorAll(selector)]
  if (root !== row && root.matches(selector)) items.unshift(root)
  return items.filter(element => own(row, element))
}

export function trackHref(anchor) {
  const href = anchor?.getAttribute('href')
  if (!href) return
  try {
    const base = anchor.ownerDocument?.location?.href
    const url = new URL(href, base || 'https://music.yandex.ru/')
    if (url.origin !== new URL(base || 'https://music.yandex.ru/').origin) return
    const direct = url.pathname.match(/^\/(?:album\/[^/]+\/)?track\/([^/]+)\/?$/)?.[1]
    if (direct) return direct
    if (/^\/(?:album\/)?track\/?$/.test(url.pathname)) {
      const ids = url.searchParams.getAll('trackId')
      if (ids.length === 1 && ids[0]) return ids[0]
    }
  } catch { return undefined }
}

export function rowId(row) {
  const explicit = row.getAttribute('data-pulsesync-track-id')
  if (explicit) return explicit
  const ids = new Set()
  for (const title of inside(row, row, titleSelector)) {
    const outer = title.closest('a[href]')
    const links = own(row, outer) ? [outer] : inside(row, title, 'a[href]')
    for (const link of links) {
      const id = trackHref(link)
      if (id) ids.add(id)
    }
  }
  return ids.size === 1 ? [...ids][0] : undefined
}

export function rowControls(row) {
  const control = only(inside(row, row, primaryControl))
  if (!control) return {}
  const play = only(inside(row, control, playSelector))
  const pause = only(inside(row, control, pauseSelector))
  const trailer = only(inside(row, row, trailerSelector))
  return {control, play, pause, trailer}
}
