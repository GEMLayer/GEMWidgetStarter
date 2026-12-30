// src/widgets/items/useItemsDragDrop.ts
// ------------------------------------------------------------------
// Drag source: starts the native OLE drag via the SDK's startNativeDrag, with
//              the payload an in-app drop receives (options.payload: the host
//              adds the source, this instance, and clears it when the drag ends).
//
// Drop target: receives via onWidgetMessage 'dnd:drop' — delivered
//              by the global drop dispatcher (drop-dispatcher.ts).
//              No longer owns its own onPush listener.
//
// L3b: rows are virtual, so nothing here reads an entries array. The
// dragged items come from `dragSource` (the selection model resolves
// them), folder targets are read from the row element (data-kind), and
// refreshes go through the listing (`refresh`).
//
// Right-drag (2026-10-17): the host asks at the drop (Move / Copy / Create shortcuts here) and
// reports copy: true / link: true.
// Alt-drop (2026-10-17): the host reports link: true; shortcuts to the dropped items are made
// in the folder dropped on (ui.createLinksFromDrop: the host uses its own copy of the drop).
// NEW (0.18.0, GEM Layer 2026-12-12): a web link dropped here (from a page, GEM Web's address bar, a browser, a web
// favorite) makes a .url shortcut to it in the folder under the cursor (ui.createLinksFromDrop); a picture dragged
// from a web page (its payload's data.file) is saved there as a file (ui.saveDroppedFile).
//
// NEW (0.24.2, Guillaume): Copy here in the folder the items are in (right-drag, dropped on the same folder) makes
// their copies there, named by the collision pattern ("name - Copy"): the backend's copy onto its own path. Dropped
// onto itself (a dragged folder) or into it (a folder inside one being dragged): nothing happens, without a word (it's
// an accident); a folder being dragged isn't lit as a place to drop while it's dragged.
// L5c: a large selection is dragged as a reference ('gex/file-selection':
// SelectionRef + count + a sample): the backend builds the OS drag data from
// it and a drop here moves it with fsTransfer, so no paths cross IPC.
// ------------------------------------------------------------------

import { ref, onUnmounted, type Ref, type ComputedRef, inject } from 'vue'
import { WidgetSdk } from 'gem/widgets'
import { filesWords } from './words.ts'
import type { GemDnDPayload, ScopedMessaging, ListingEntry, SelectionRef, FileSelectionData, FileRefData } from 'gem/widgets'

/** What a drag carries: the entries themselves, or a large selection as a reference. */
export type ItemsDragSource =
    | { entries: ListingEntry[] }
    | { selection: SelectionRef; count: number; dir: string; sample: ListingEntry[] }


export interface UseItemsDragDropOptions {
    sourceId:       string
    messaging:      ScopedMessaging       // ← passed in from Widget.vue, not created here
    cwd:            Ref<string>
    merged:         ComputedRef<any>
    marqueeActive:  ComputedRef<boolean>
    /**
     * NEW (0.27.1): the pane's root element. GEM Layer can show a widget in another of its windows (one per screen):
     * its points and its press are read in the window the pane is in, never the main one (`document`).
     */
    rootEl?:        Ref<HTMLElement | null>
    /** What to drag when `entry` is pressed: the selection if it contains it, else just it. */
    dragSource:     (entry: ListingEntry) => Promise<ItemsDragSource>
    /** A drag crossed the threshold (keeps a multi-selection from collapsing). */
    onDragStarted?: () => void
    /** Reload the listed folder. */
    refresh:        () => void
    emit:           (event: string, payload: any) => void
}

export interface UseItemsDragDropReturn {
    isDragging:       Ref<boolean>
    isDropActive:     Ref<boolean>
    folderDropTarget: Ref<string | null>
    onItemPointerDown: (entry: ListingEntry, event: PointerEvent) => void
    dispose:          () => void
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function normalizeDir(p: string | null | undefined): string {
    if (!p) return ''
    return p.replace(/[\\/]+/g, '\\').replace(/[\\]+$/, '').toLowerCase()
}

function guessMimeType(filename: string): string {
    const ext = filename.toLowerCase().split('.').pop() || ''
    const map: Record<string, string> = {
        mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac',
        m4a: 'audio/mp4', aac: 'audio/aac', webm: 'audio/webm', opus: 'audio/opus',
        mp4: 'video/mp4', mkv: 'video/x-matroska',
        jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
        gif: 'image/gif', webp: 'image/webp',
        txt: 'text/plain', json: 'application/json', pdf: 'application/pdf',
    }
    return map[ext] || 'application/octet-stream'
}

function toFileRef(e: ListingEntry): FileRefData {
    return {
        path: e.FullPath,
        name: e.Name ?? '',
        size: e.Size ?? 0,
        mimeType: guessMimeType(e.FullPath),
        isDirectory: e.Kind === 'dir',
    }
}

function isVfsPath(p: string): boolean {
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(p)
}

function leafName(p: string): string {
    const t = p.replace(/[\\/]+$/, '')
    return t.slice(Math.max(t.lastIndexOf('\\'), t.lastIndexOf('/')) + 1)
}

function joinDir(dir: string, name: string): string {
    const sep = dir.includes('/') && !dir.includes('\\') ? '/' : '\\'
    return /[\\/]$/.test(dir) ? dir + name : dir + sep + name
}

function findFolderTarget(startEl: Element | null): string | null {
    const row = startEl?.closest?.('.row[data-path]') as HTMLElement | null
    if (!row || row.dataset.kind !== 'dir') return null
    return row.dataset.path || null
}

// ── Composable ─────────────────────────────────────────────────────────────────

export function useItemsDragDrop(options: UseItemsDragDropOptions): UseItemsDragDropReturn {
    const { sourceId, messaging, cwd, merged, marqueeActive, dragSource, refresh } = options
    // startNativeDrag: the SDK's, which says which widget drags (sandbox C3b).
    const sdk = inject<WidgetSdk>('widgetSdk')
    const { fsMove, fsCopy, fsTransfer, resolveDropRefs, startNativeDrag, authorizeFileRefs } = sdk ?? {}
    const ui = sdk?.ui?.()
    const { tn } = filesWords(sdk)   // NEW (0.28.0): its words in GEM Layer's language
    const { send, on } = messaging

    /** NEW (0.27.1): the document the pane is shown in (GEM Layer's main window or another of its windows). */
    const paneDoc = (): Document => options.rootEl?.value?.ownerDocument ?? document

    const isDragging       = ref(false)
    const isDropActive     = ref(false)
    const folderDropTarget = ref<string | null>(null)

    let cleanupDrag: (() => void) | null = null
    /** NEW (0.24.2): the paths this pane's last drag carries (normalized), to know a drop onto one of them. */
    let draggedHere = new Set<string>()
    /** <path> is (or is inside) one of the items this pane is dragging. */
    function isDraggedHere(path: string | null | undefined): boolean {
        const n = normalizeDir(path)
        if (!n) return false
        for (const d of draggedHere) if (n === d || n.startsWith(d + '\\')) return true
        return false
    }

   // true while startNativeDrag resolves async VFS extraction —
   // prevents resetDragState from firing before cleanupDrag is assigned
   let extracting = false

    // ── Drag teardown ──────────────────────────────────────────────────────────

   function resetDragState() {
       if (extracting) return
       isDragging.value       = false
    console.log('[items-dnd] resetDragState ran — isDragging now false')
       isDropActive.value     = false
       folderDropTarget.value = null
       // The SDK's cleanup also clears this drag's in-app payload.
       cleanupDrag?.()
       cleanupDrag = null
   }

    // ── Drop execution ─────────────────────────────────────────────────────────

    /** op: 'copy' when chosen in the right-drag menu ("Copy here"); otherwise a move. */
    async function executeDrop(payload: GemDnDPayload, x: number, y: number, op: 'move' | 'copy' = 'move') {
        console.log('[items] executeDrop called', {
            payloadType: payload.type,
            srcId: payload.source?.widgetId,
            sourceId,
            specificTarget: findFolderTarget(paneDoc().elementFromPoint(x, y)),
            cwd: cwd.value,
        })
        if (payload.type !== 'gex/file-refs' && payload.type !== 'gex/file-selection') return

        const srcId = payload.source?.widgetId

        const el = paneDoc().elementFromPoint(x, y)
        const specificTarget = findFolderTarget(el)

        // 0.24.2: dropped onto one of the dragged folders (or into it): nothing, silently
        if (srcId === sourceId && isDraggedHere(specificTarget)) return
        // Dropped back on this pane's own folder: a move has nothing to do; Copy here makes copies (0.24.2)
        if (srcId === sourceId && !specificTarget && op !== 'copy') return

        try {
            const auth = await authorizeFileRefs!('gem-files', sourceId, payload)
            if (!auth?.ok) {
                console.warn('[items] drop not authorized:', auth?.reason)
                return
            }

            const target = specificTarget ?? cwd.value ?? merged.value?.rpath ?? ''
            if (!target) return
            const destNorm = normalizeDir(target)

            // A large selection: moved by the backend as one job (any size).
            if (payload.type === 'gex/file-selection' && !isVfsPath(target)) {
                const data = payload.data as FileSelectionData
                if (normalizeDir(data.dir) === destNorm && op !== 'copy') return   // 0.24.2: Copy here duplicates
                if (!fsTransfer) return
                await fsTransfer(op, data.selection, data.dir, target, data.count)
                refresh()
                if (srcId && srcId !== sourceId && op === 'move') send(srcId, 'fs:refresh-after-drop', { kind: 'fs.move', target })
                return
            }

            // Paths (a vault target takes them one by one, so a selection is resolved first).
            const refs: FileRefData[] = payload.type === 'gex/file-selection'
                ? (await resolveDropRefs?.(payload)) ?? []
                : (payload.data ?? []) as FileRefData[]
            if (!refs.length) return

            const sources = refs
                .map(r => String(r?.path ?? ''))
                .filter(p => {
                    if (!p) return false
                    // 0.24.2: onto itself or into itself: left out, silently (an accident, never an error to report)
                    const own = normalizeDir(p)
                    if (destNorm === own || destNorm.startsWith(own + '\\')) return false
                    if (op === 'copy') return true   // Copy here in its own folder: a copy beside it
                    const m = p.match(/^(.*[\\/])[^\\/]+$/)
                    return normalizeDir(m ? m[1] : '') !== destNorm
                })

            if (!sources.length) return

            // fsMove is VFS-aware in the SDK — VFS sources are extracted and
            // copied transparently; physical sources are moved as normal.
            // `to` is the full destination path (folder + name); a vault
            // target (scheme://) still takes the folder: the vault names it.
            const items = sources.map(from => ({ from, to: isVfsPath(target) ? target : joinDir(target, leafName(from)) }))
            await (op === 'copy' ? fsCopy : fsMove)?.(items)
            refresh()

            // Notify source widget to refresh if cross-widget move
            if (srcId && srcId !== sourceId && op === 'move') {
                send(srcId, 'fs:refresh-after-drop', { kind: 'fs.move', target })
            }
            
        } catch (err) {
            console.error('[items] drop failed:', err)
        }
    }

    // ── Receive drops from global dispatcher ───────────────────────────────────

    on('dnd:drop', async (msg: any) => {
        const { x, y, data: payload, link, copy } = msg.payload
        isDropActive.value    = true
        folderDropTarget.value = findFolderTarget(paneDoc().elementFromPoint(x, y))
        if (payload?.type === 'gex/url') {
            // 0.18.0: a picture from a web page: saved here; a web link: a .url shortcut to it
            const target = folderDropTarget.value ?? cwd.value ?? merged.value?.rpath ?? ''
            if (target && !isVfsPath(target) && ui) {
                try {
                    const made = payload.data?.file && !link && ui.saveDroppedFile
                        ? !!(await ui.saveDroppedFile(target))
                        : ui.createLinksFromDrop ? (await ui.createLinksFromDrop(target)) > 0 : false
                    if (made) refresh()
                }
                catch (err) { console.error('[items] web drop failed:', err) }
            }
        } else if (link) {
            // Alt held: shortcuts in the folder under the cursor (or this one), nothing moved.
            const target = folderDropTarget.value ?? cwd.value ?? merged.value?.rpath ?? ''
            if (target && !isVfsPath(target) && ui?.createLinksFromDrop) {
                try { if (await ui.createLinksFromDrop(target)) refresh() }
                catch (err) { console.error('[items] link drop failed:', err) }
            }
        } else {
            await executeDrop(payload, x, y, copy ? 'copy' : 'move')
        }
        resetDragState()
        isDropActive.value    = false
        folderDropTarget.value = null
    })

    // ── Drag-over hover ────────────────────────────────────────────────────────

    function onNativeDragOver(x: number, y: number) {
        isDropActive.value    = true
        // 0.24.2: a folder being dragged isn't a place to drop it (not lit)
        const target = findFolderTarget(paneDoc().elementFromPoint(x, y))
        folderDropTarget.value = isDraggedHere(target) ? null : target
    }

    function onNativeDragLeave() {
        isDropActive.value    = false
        folderDropTarget.value = null
    }

    async function onExternalResult(effect: string) {
        console.log('[items-dnd] onExternalResult fired, effect:', effect, 'extracting:', extracting)
        extracting = false
        resetDragState()
        console.log('[items-dnd] after resetDragState, isDragging:', isDragging.value)
        if (effect === 'move') refresh()
    }

    // ── Pointer-down entry point ───────────────────────────────────────────────

    function onItemPointerDown(entry: any, ev: PointerEvent) {
        console.log('[items-dnd] onItemPointerDown called', { entry: entry.Name, button: ev.button })
        // Left, or right (a right-drag asks where it is dropped: Move / Copy / Create shortcuts, 2026-10-17).
        if ((ev.button !== 0 && ev.button !== 2) || marqueeActive.value) return

        // No pointer events reach the page while an OS drag runs, so a drag
        // state still set here is left over from a drag that ended without
        // telling us: clear it rather than ignoring every later drag.
        if (isDragging.value) {
            extracting = false
            resetDragState()
        }

        const startX = ev.clientX
        const startY = ev.clientY
        const THRESHOLD = 5

        async function onMove(moveEv: PointerEvent) {
            const dx = moveEv.clientX - startX
            const dy = moveEv.clientY - startY
            if (dx * dx + dy * dy < THRESHOLD * THRESHOLD) return

            teardown()
            if (isDragging.value) return
            isDragging.value = true
            options.onDragStarted?.()

            // The selection resolves what is dragged (it may hold rows that are
            // not loaded); a large one comes back as a reference.
            let source: ItemsDragSource
            try {
                source = await dragSource(entry)
            } catch (err) {
                console.warn('[items-dnd] drag cancelled:', err)
                isDragging.value = false
                return
            }

            const ghostIcon = entry.Kind === 'dir' ? '📁' : '📄'
            const callbacks = {
                onDragOver:      onNativeDragOver,
                onDragLeave:     onNativeDragLeave,
                onDrop:          () => resetDragState(),
                onExternalResult,
            }

            if ('selection' in source) {
                // 0.24.2: a large selection: the pressed item and the sample are known (enough for "onto itself")
                draggedHere = new Set([entry.FullPath, ...source.sample.map(e => e.FullPath)].map(normalizeDir))
                const data: FileSelectionData = {
                    selection: source.selection,
                    count: source.count,
                    dir: source.dir,
                    sample: source.sample.map(toFileRef),
                }
                console.log('[items] drag of a selection reference', { count: source.count, sourceId })

                extracting = true
                startNativeDrag!(
                    { selection: source.selection, count: source.count },
                    {
                        // Past the OS drag limit, other apps refuse it: the cursor
                        // tip says why while over them (the host's refusal rules).
                        label: tn('{count} item', '{count} items', source.count),
                        icon: ghostIcon,
                        count: source.count,
                    },
                    callbacks,
                    moveEv.clientX,
                    moveEv.clientY,
                    { payload: { type: 'gex/file-selection', data } },
                ).then(({ cleanup, started }) => {
                    extracting = false
                    if (!started) { resetDragState(); return }
                    cleanupDrag = cleanup
                }).catch(() => {
                    extracting = false
                    resetDragState()
                })
                return
            }

            const items = source.entries
            if (!items.length) { isDragging.value = false; return }
            draggedHere = new Set(items.map(e => normalizeDir(e.FullPath)))   // 0.24.2

            const paths = items.map(e => e.FullPath)
            console.log('[items] onItemPointerDown threshold crossed — starting the drag', {
                paths: paths.length,
                sourceId,
            })

            extracting = true
            startNativeDrag!(
                paths,
                {
                    label: paths.length > 1 ? tn('{count} item', '{count} items', paths.length) : entry.Name,
                    icon:  ghostIcon,
                    count: paths.length,
                },
                callbacks,
                moveEv.clientX,
                moveEv.clientY,
                // VFS drag hooks receive the dragged entries; payload: what a drop in
                // GEM Layer receives (the host adds this widget as the source).
                { cwd: cwd.value, entries: items, payload: { type: 'gex/file-refs', data: items.map(toFileRef) } },
            ).then(({ cleanup, started }) => {
                extracting = false

                // Not started: cancelled by a VFS hook (e.g. all-ghost
                // selection) or the pointer came up while resolving.
                if (!started) {
                    resetDragState()  // clears payload, resets isDragging
                    return
                }

                cleanupDrag = cleanup
            }).catch(() => {
                extracting = false
                resetDragState()
            })
        }

        function onUp() { teardown() }

        function teardown() {
            doc.removeEventListener('pointermove', onMove)
            doc.removeEventListener('pointerup', onUp)
            doc.removeEventListener('pointercancel', onUp)
        }

        // CHANGED (0.27.1): the press's own document (the pane may be in another of GEM Layer's windows: `document` is
        // the main one's, which sees none of these moves)
        const doc = (ev.target as Node | null)?.ownerDocument ?? paneDoc()
        doc.addEventListener('pointermove', onMove)
        doc.addEventListener('pointerup', onUp)
        doc.addEventListener('pointercancel', onUp)
    }

    // ── Cleanup ────────────────────────────────────────────────────────────────

   function dispose() {
       extracting = false
       resetDragState()
   }

    onUnmounted(() => dispose())

    return {
        isDragging,
        isDropActive,
        folderDropTarget,
        onItemPointerDown,
        dispose,
    }
}