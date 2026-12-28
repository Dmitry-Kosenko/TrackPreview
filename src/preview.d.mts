interface Prefs {
    coverAction: string
    blankAction: string
    resumeAfter: boolean
    showMissingHint: boolean
}
interface Snapshot {
    track?: {id: string} | null
    isPlaying: boolean
    status: string
}
export function activate(doc: Document, prefs: () => Prefs, snapshot: () => Promise<Snapshot>):
    { click: EventListener; dispose: () => void }
