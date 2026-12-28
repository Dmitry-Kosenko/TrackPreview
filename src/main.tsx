import { defineAddon } from '@pulsesync/addon-sdk'
import addonConfig from '../addon.config.mjs'
import { settings } from './settings'
import { activate } from './preview.mjs'
import { installPlayIcon } from './play-icon'

export default defineAddon({
    id: addonConfig.id,
    name: addonConfig.name,
    settings,
    start(api) {
        const controller = activate(document, () => settings.store, () => api.client.getPlayerSnapshot())
        api.onCleanup(controller.dispose)
        const icon = installPlayIcon(api.assets.url, () => settings.store.coverAction === 'preview')
        api.onCleanup(icon.dispose)
        api.onCleanup(api.settings.onChange(icon.update))
        api.listen(window, 'click', controller.click, { capture: true })
    },
})
