export const test: (id: string) => string
export const rowSelector: string
export const titleSelector: string
export const primaryControl: string
export const playSelector: string
export const pauseSelector: string
export const trailerSelector: string
export const usable: (button: Element | undefined) => boolean | undefined
export function trackHref(anchor: Element | null | undefined): string | undefined
export function rowId(row: Element): string | undefined
export function rowControls(row: Element): { control?: Element; play?: Element; pause?: Element; trailer?: Element }
