import { defineAddonSettings, SettingType } from '@pulsesync/addon-sdk'

const actions = [
    { label: 'Запустить трейлер', value: 'preview' },
    { label: 'Включить трек целиком', value: 'full' },
    { label: 'Как в Яндекс Музыке', value: 'native' },
] as const

export const settings = defineAddonSettings([
    {
        title: 'Действия в списке треков',
        items: {
            coverAction: { type: SettingType.SELECT, name: 'Play над обложкой', default: 'preview', options: actions },
            blankAction: { type: SettingType.SELECT, name: 'Клик по пустому месту строки', default: 'full', options: actions },
        },
    },
    {
        title: 'Предпросмотр',
        items: {
            resumeAfter: {
                type: SettingType.BOOLEAN, name: 'Продолжать музыку после трейлера',
                description: 'Только если музыка играла до первого предпросмотра.', default: true,
            },
            showMissingHint: {
                type: SettingType.BOOLEAN, name: 'Показывать подсказку, если нет трейлера',
                description: 'Значок предупреждения появляется даже при отключённой подсказке. Музыка продолжает играть.', default: true,
            },
        },
    },
])
