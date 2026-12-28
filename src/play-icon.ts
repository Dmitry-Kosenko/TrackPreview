import {rowSelector, titleSelector, primaryControl, playSelector, trailerSelector} from './track-row.mjs'

// Keep the native button, accessible name, hover state and click target.
export function installPlayIcon(assetUrl: (name: string) => string, previewEnabled: () => boolean) {
    const style = document.createElement('style')
    const image = new Image()
    // For rows without PulseSync's track-id, require a native track-title link.
    const trackLink = ':is([href*="/track/"],[href*="/track?"][href*="trackId="])'
    const identified = ':is([data-pulsesync-track-id],:has(' + titleSelector + trackLink + ',' + titleSelector + ' a' + trackLink + '))'
    const row = rowSelector + identified + ':not([data-test-id="TRAILER_MODAL"] *)'
    const cover = row + ' ' + primaryControl
    const enabledPlay = playSelector + ':not(:disabled):not([aria-disabled="true"])'
    const withinControls = (scope: string) => ':is(' + scope + ' ' + primaryControl + ' ' + enabledPlay + ',' + scope + ' ' + primaryControl + enabledPlay + ')'
    const play = withinControls(row)
    let fallback = false
    const available = trailerSelector + ':not(:disabled):not([aria-disabled="true"])'
    const missing = withinControls(row + ':not(:has(' + available + '))')
    let loaded = false
    function update() {
        if (!loaded) return
        const warning = previewEnabled() ? `
            ${missing} {
                background-image: none !important;
                position: relative;
            }
            ${missing}::after {
                content: "" !important;
                display: block !important;
                position: absolute !important;
                inset: 12.5% !important;
                width: 75% !important;
                height: 75% !important;
                border-radius: 0 !important;
                background: #ffcf19 !important;
                opacity: 1 !important;
                pointer-events: none !important;
                clip-path: polygon(evenodd,
                    50% 4%, 100% 92%, 0 92%, 50% 4%,
                    45% 34%, 55% 34%, 55% 63%, 45% 63%, 45% 34%, 50% 4%,
                    45% 71%, 55% 71%, 55% 81%, 45% 81%, 45% 71%, 50% 4%);
            }
        ` : ''
        style.textContent = `
            ${cover} [class*="PlayButtonWithCover_control__"]:has(${enabledPlay}) {
                background: transparent !important;
            }
            ${play} {
                width: 100% !important;
                height: 100% !important;
                max-width: none !important;
                max-height: none !important;
                padding: 0 !important;
                border: 0 !important;
                border-radius: 0 !important;
                transform: none !important;
                background: transparent url(${JSON.stringify(image.src)}) center / 75% 75% no-repeat !important;
            }
            ${play} > *, ${play}::before, ${play}::after {
                opacity: 0 !important;
            }
            ${warning}
        `
    }
    image.onload = () => {
        loaded = true
        update()
        document.head.append(style)
    }
    // Only replace Play once the icon has actually loaded.
    image.onerror = () => {
        if (fallback) return
        fallback = true
        image.src = assetUrl('Assets/play.png')
    }
    image.src = assetUrl('play.png')
    function dispose() {
        loaded = false
        image.onload = image.onerror = null
        style.remove()
    }
    return { update, dispose }
}
