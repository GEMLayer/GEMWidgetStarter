// widgets/media-library/useLibraryScan.ts
//
// The media folders and their scan: the list of sources (per owner, 'media-sources'), the
// recursive scan (no cap since 2026-10-26), what the previous scans saw ('scan-history': New arrivals), and the
// lifecycle cache that spares a remount from scanning again.
// CHANGED (0.21.0, 2026-12-07, Guillaume): the scan is a job in its worker (scan-job.ts, scan-worker.ts), its card in
// the operations tray while the Video Club is off screen; the shelves fill with what's found as it comes (a first scan:
// a rescan keeps the shelves it has); a scan still running when the Video Club comes back is followed, one that ended
// meanwhile taken from its cell. On the page as before where GEM Layer has no jobs in a worker.
// CHANGED (0.25.0, 2026-12-23, Guillaume: "only rescan what's necessary on going back to the Video Club"): the last
// scan is kept in the 'scan-index' document (scan-index.ts). On mount the shelves come at once (this session's last
// scan, else the saved one), then the folders' dates are read in one call: nothing changed, nothing more (no strip;
// "Checking the media folders" only past QUIET_MS); else only the changed folders are listed, with any new folder
// under them. A full scan once a day (FULL_SCAN_MS), and ⚙ ▸ Scan again. Adding or removing a source lists only it.
import { t as tr, tn, num } from './words.ts'   // NEW (0.26.1, GEM Layer's V3)
import { onBeforeUnmount, ref, type Ref } from 'vue'
import type { WidgetJob } from 'gem/widgets'
import type { MovieItem } from './movie-types'
import { copyItems, errorText, type LibraryContext } from './context'
import { bundleMovieExtras, createScannedLibrary, flattenLibraryExtras } from './media'
import { loadScanHistory, mediaPathKey, mergeScanHistory, saveScanHistory } from './scan-history'
import { scanVideoSources, type ScannedVideo, type ScanProgress, type ScanResult, type ScanSeed } from './scanner'
import { diffFolders, indexFor, loadScanIndex, needsFullScan, nothingChanged, saveScanIndex, type ScanIndex } from './scan-index'
import { SCAN_DONE_CELL, SCAN_FOUND_CELL, SCAN_JOB, SCAN_PROGRESS_CELL, scanLine, type ScanBegin, type ScanDone, type ScanFound, type ScanMessage } from './scan-job'
import { loadMediaSources, saveMediaSources } from './sources'
import type { Covers } from './useCovers'
import type { MetadataEdits } from './useMetadataEdits'
import type { TmdbMatching } from './useTmdbMatching'
import { restorePersistedTmdbMetadata } from './tmdb'

export type ScanState = 'idle' | 'scanning' | 'ready' | 'error'

/** 0.21.0: the shelves rebuilt from what's found at most this often (a big library's first scan) */
const SHOW_FOUND_MS = 2000
/** 0.25.0: the check for changes says so only when it takes longer than this */
const QUIET_MS = 2000

/** A plain copy (Vue's reactive objects can't be sent to a worker) */
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export function sourceLabel(path: string): string {
  return path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || path
}

export function useLibraryScan(ctx: LibraryContext, covers: Covers, edits: MetadataEdits, tmdb: TmdbMatching) {
  const { sdk, items, sources, scanShelf } = ctx
  const state = ref<ScanState>('idle')
  /** 0.21.0: the lifecycle's cells (the same across remounts; the card reads the progress) */
  const cell = <T,>(key: string, initial: T): Ref<T> => ctx.life?.persistRef<T>(key, initial, { transient:true }) ?? ref(initial) as Ref<T>
  const progress = cell<ScanProgress | null>(SCAN_PROGRESS_CELL, null)
  const found = cell<ScanFound | null>(SCAN_FOUND_CELL, null)
  const ended = cell<ScanDone | null>(SCAN_DONE_CELL, null)
  let unmounted = false
  onBeforeUnmount(() => { unmounted = true })
  const warnings = ref<string[]>([])
  const truncated = ref(false)
  const error = ref('')
  let knownPaths = new Set<string>()
  /** 0.25.0: the last scan, as saved (scan-index.ts) */
  let index: ScanIndex | null = null
  /** 0.25.0: how many videos the last scan found that weren't there before (0: none, or nothing scanned) */
  const added = ref(0)

  async function loadSources() {
    try {
      sources.value = await loadMediaSources(sdk, ctx.owner, sources.value)
    } catch (failure) {
      console.warn('[Media Library] Could not load saved media sources:', failure)
    }
  }

  async function persistSources() {
    try {
      await saveMediaSources(sdk, ctx.owner, sources.value)
    } catch (failure) {
      console.warn('[Media Library] Could not save media sources:', failure)
      ctx.snack('sources', tr('The media folder list could not be saved.'), 6000)
    }
  }

  async function loadHistory() {
    try {
      knownPaths = new Set(await loadScanHistory(sdk, ctx.owner))
    } catch (failure) {
      console.warn('[Media Library] Could not load scan history:', failure)
    }
    // 0.25.0: and the last scan (the shelves at once, only the changes listed)
    try {
      index = await loadScanIndex(sdk, ctx.owner)
    } catch (failure) {
      console.warn('[Media Library] Could not load the last scan:', failure)
    }
  }

  /** The library's items as the user sees them: custom cover and local edits on top. */
  function decorate(item: MovieItem): MovieItem {
    const local = edits.apply(item)
    const artwork = covers.customArtwork(item.path)
    return artwork ? { ...local, artwork } : local
  }

  /** 0.21.0: the shelves from the videos found so far (a first scan's: no details yet, so no transport streams) */
  let shownAt = 0
  function showFound(videos: readonly ScannedVideo[], now = false) {
    if (!now && Date.now() - shownAt < SHOW_FOUND_MS) return
    shownAt = Date.now()
    const playable = videos.filter(video => video.extension !== '.ts')
    const restored = restorePersistedTmdbMetadata(createScannedLibrary(playable, ['',''], new Map()), tmdb.shownRecords.value)
    items.value = bundleMovieExtras(tmdb.markMisses(restored.items).map(decorate))
  }

  /**
   * 0.21.0: follows the scan job: its progress and what it finds into the lifecycle's cells (and onto the shelves when
   * <showing>), its result into the `ended` cell and returned; null when it ended without one (Stop, GEM Layer closing,
   * a crash). Not tied to this mount: off screen the cells still fill, and the next mount takes the result.
   */
  function followScan(job: WidgetJob, revision: number, key: string, showing: boolean): Promise<ScanResult | null> {
    return new Promise(resolve => {
      let settle = (_: ScanResult | null) => {}
      const off = job.worker!.onMessage(raw => {
        const m = raw as ScanMessage
        if (m.t === 'step') {
          progress.value = m.progress
          const so = found.value?.sourceKey === key ? found.value.videos : []
          found.value = { sourceKey:key, videos:m.found.length ? so.concat(m.found) : so }
          if (showing && !unmounted && revision === ctx.revision()) showFound(found.value.videos)
        } else if (m.t === 'done') {
          ended.value = { sourceKey:key, result:m.result }
          settle(m.result)
        }
      })
      const timer = setInterval(() => { if (!job.alive || !job.worker?.alive) settle(null) }, 500)
      settle = value => { off(); clearInterval(timer); resolve(value) }
    })
  }

  /** 0.21.0: the scan as a job (a newer one ends the one running); null when GEM Layer has no jobs in a worker */
  async function scanByJob(revision: number, key: string, previous: ScannedVideo[], seed?: ScanSeed): Promise<{ result: ScanResult | null } | null> {
    const jobs = sdk?.jobs?.()
    if (!jobs) return null
    jobs.current(SCAN_JOB)?.end()
    let job: WidgetJob
    try { job = jobs.ensure(SCAN_JOB, { title:scanLine(null).text }) } catch (failure) { console.warn('[Media Library] no job for the scan', failure); return null }
    if (!job.worker) { job.end(); return null }
    found.value = { sourceKey:key, videos:[] }
    ended.value = null
    const following = followScan(job, revision, key, !previous.length)
    const begin: ScanBegin = { roots:plain(sources.value), previous:plain(previous), details:!!sdk?.mediaInfo, ...(seed ? { seed:plain(seed) } : {}) }
    try { await job.worker.call('begin', begin) } catch (failure) {
      console.warn("[Media Library] the scan's job didn't start", failure)
      job.end()
      return null
    }
    return { result:await following }
  }

  /** The scan's result on the shelves: matched titles, New arrivals, the history, the lifecycle cache. */
  async function finishScan(revision: number, key: string, result: ScanResult, before: ScannedVideo[] = []): Promise<boolean> {
    await tmdb.noteScanned(result.videos)
    if (revision !== ctx.revision()) return false
    const discovered = new Set(result.videos.map(video => mediaPathKey(video.path)).filter(path => !knownPaths.has(path)))
    // 0.25.0: the shelves were up already: what changed, in a word (the strip only showed while folders were listed)
    if (before.length) noteChanges(discovered.size, before, result.videos)
    added.value = discovered.size
    const restored = restorePersistedTmdbMetadata(createScannedLibrary(result.videos, ['',''], new Map()), tmdb.shownRecords.value)
    items.value = bundleMovieExtras(tmdb.markMisses(restored.items).map(item => {
      const decorated = decorate(item)
      return decorated.path ? { ...decorated, newArrival:discovered.has(mediaPathKey(decorated.path)) } : decorated
    }))
    tmdb.noteRestored(restored.restored)
    const history = mergeScanHistory(knownPaths, result.videos.map(video => video.path), !result.truncated && !result.warnings.length)
    knownPaths = new Set(history)
    try {
      await saveScanHistory(sdk, ctx.owner, history)
    } catch (failure) {
      console.warn('[Media Library] Could not save scan history:', failure)
    }
    if (revision !== ctx.revision()) return false
    warnings.value = result.warnings
    truncated.value = result.truncated
    state.value = 'ready'
    progress.value = null
    found.value = null
    scanShelf.value = {
      sourceKey:key,
      videos:result.videos.map(video => ({ ...video, probe:video.probe ? { ...video.probe } : undefined })),
      items:copyItems(items.value),
      warnings:[...result.warnings],
      truncated:result.truncated,
    }
    void covers.hydratePreferred(result.videos, revision)
    await keepIndex(result)
    return true
  }

  /** 0.25.0: the scan saved for the next start (scan-index.ts); a scan from an older version (no folders): not */
  async function keepIndex(result: ScanResult) {
    if (!result.folders?.length) return
    const now = Date.now()
    index = {
      fullAt:result.full !== false ? now : (index?.fullAt ?? 0),
      savedAt:now,
      folders:result.folders,
      videos:plain(result.videos),
      warnings:[...result.warnings],
      truncated:result.truncated,
    }
    try {
      await saveScanIndex(sdk, ctx.owner, index)
    } catch (failure) {
      console.warn('[Media Library] Could not save the last scan:', failure)
    }
  }

  /** 0.25.0: "3 new videos on the shelves" (and the ones gone), after a scan of shelves already up. */
  function noteChanges(added: number, before: ScannedVideo[], after: ScannedVideo[]) {
    const now = new Set(after.map(video => mediaPathKey(video.path)))
    const gone = before.filter(video => !now.has(mediaPathKey(video.path))).length
    // CHANGED (0.26.1): each part a whole text (joined by ", ", a list)
    const parts = [added ? tn('{count} video new on the shelves', '{count} videos new on the shelves', added, { count: num(added) }) : '', gone ? tn('{count} video gone', '{count} videos gone', gone, { count: num(gone) }) : ''].filter(Boolean)
    if (parts.length) ctx.snack('changes', `${parts.join(', ')}.`, 4000)
  }

  /** 0.25.0: the saved scan on the shelves (a new start: no scan of this session yet) */
  function showIndex(saved: ScanIndex, revision: number, key: string) {
    const restored = restorePersistedTmdbMetadata(createScannedLibrary(saved.videos, ['',''], new Map()), tmdb.shownRecords.value)
    items.value = bundleMovieExtras(tmdb.markMisses(restored.items).map(decorate))
    tmdb.noteRestored(restored.restored)
    warnings.value = [...saved.warnings]
    truncated.value = saved.truncated
    state.value = 'ready'
    progress.value = null
    scanShelf.value = {
      sourceKey:key,
      videos:saved.videos.map(video => ({ ...video, probe:video.probe ? { ...video.probe } : undefined })),
      items:copyItems(items.value),
      warnings:[...saved.warnings],
      truncated:saved.truncated,
    }
    void covers.hydratePreferred(saved.videos, revision)
  }

  /**
   * 0.25.0: the saved folders' dates, read in one call: 'same' (nothing to list), a seed (the folders to list again),
   * 'full' (couldn't tell: a full scan), null (a newer scan began). Quiet unless it takes longer than QUIET_MS.
   */
  async function checkIndex(saved: ScanIndex, revision: number): Promise<ScanSeed | 'same' | 'full' | null> {
    const timer = setTimeout(() => {
      if (revision !== ctx.revision()) return
      state.value = 'scanning'
      progress.value = { phase:'check', folders:saved.folders.length, videos:saved.videos.length, current:'' }
    }, QUIET_MS)
    try {
      const dates = await sdk!.fsDates!(saved.folders.map(folder => folder.path))
      if (revision !== ctx.revision()) return null
      const diff = diffFolders(saved.folders, dates)
      if (nothingChanged(diff, sources.value)) return 'same'
      console.info(`[Media Library] ${diff.changed.length} changed and ${diff.gone.length} removed of ${saved.folders.length} folders: listing those again.`)
      return { unchanged:diff.unchanged, changed:diff.changed }
    } catch (failure) {
      console.warn("[Media Library] Could not read the folders' dates: a full scan.", failure)
      return 'full'
    } finally {
      clearTimeout(timer)
    }
  }

  /**
   * Scans the sources. Without `force`: a scan that ended while the Video Club was away is taken, one still running is
   * followed (0.21.0), else (0.25.0) the shelves come at once (the lifecycle cache, else the saved scan) and only the
   * folders whose date changed are listed again (none: no scan at all). `force`: every folder (⚙ ▸ Scan again).
   */
  async function scan(force = false): Promise<boolean> {
    const revision = ctx.nextRevision()
    added.value = 0
    covers.resetForScan(force)
    warnings.value = []
    truncated.value = false
    error.value = ''
    if (!sources.value.length || !sdk?.openListing) {
      items.value = []
      scanShelf.value = null
      state.value = 'idle'
      return false
    }
    const key = ctx.sourceKey()
    const cached = scanShelf.value
    try {
      if (!force) {
        // 0.21.0: ended off screen: its result, now
        const waiting = ended.value
        if (waiting?.sourceKey === key) {
          ended.value = null
          state.value = 'scanning'
          return await finishScan(revision, key, waiting.result)
        }
        // 0.21.0: still running (the Video Club was away): followed, its finds on the shelves meanwhile
        const running = sdk.jobs?.().current(SCAN_JOB)
        if (running?.worker?.alive && found.value?.sourceKey === key) {
          state.value = 'scanning'
          const showing = !(cached?.sourceKey === key && cached.videos.length)
          if (showing) showFound(found.value.videos, true)
          else restoreCached(cached!, revision)
          state.value = 'scanning'
          const result = await followScan(running, revision, key, showing)
          if (revision !== ctx.revision() || unmounted) return false
          if (!result) return stoppedScan(cached?.sourceKey === key)
          ended.value = null
          return await finishScan(revision, key, result)
        }
        // 0.25.0: the shelves at once (this session's last scan, else the saved one), then only what changed
        const shown = cached?.sourceKey === key
        if (shown) restoreCached(cached, revision)
        const saved = indexFor(index, sources.value)
        if (!shown && saved?.videos.length) showIndex(saved, revision, key)
        // No saved scan yet (this session scanned with an older version) or GEM Layer can't date folders: as before
        if (shown && (!saved || !sdk.fsDates)) return true
        if (saved && sdk.fsDates && !needsFullScan(saved, Date.now())) {
          const plan = await checkIndex(saved, revision)
          if (plan === null || revision !== ctx.revision() || unmounted) return false
          if (plan === 'same') {
            if (!shown && !saved.videos.length) showIndex(saved, revision, key)
            state.value = 'ready'
            progress.value = null
            return true
          }
          if (plan !== 'full') return await scanFolders(revision, key, saved.videos, plan)
        }
        return await scanFolders(revision, key, shown ? cached!.videos : saved?.videos ?? [])
      }
      return await scanFolders(revision, key, cached?.sourceKey === key ? cached.videos : indexFor(index, sources.value)?.videos ?? [])
    } catch (failure) {
      if (revision !== ctx.revision()) return false
      error.value = errorText(failure)
      state.value = 'error'
      return false
    }
  }

  /**
   * The folders listed (0.25.0: those of <seed> only, else all of them), as a job when GEM Layer can. <previous>: the
   * videos already on the shelves (they stay up while a big library is read again; their media details kept).
   */
  async function scanFolders(revision: number, key: string, previous: ScannedVideo[], seed?: ScanSeed): Promise<boolean> {
    try {
      // The shelves stay up while the folders are read again (a rescan of a big library takes a while).
      if (!previous.length) items.value = []
      state.value = 'scanning'
      progress.value = { phase:'folders', folders:0, videos:0, current:sources.value[0] }
      const onProgress = (next: ScanProgress) => { if (revision === ctx.revision()) progress.value = next }
      const isCancelled = () => revision !== ctx.revision()
      // 0.21.0: the scan's job (its worker), else on the page as before
      const byJob = await scanByJob(revision, key, previous, seed)
      const result = byJob ? byJob.result : await scanVideoSources(sdk!, sources.value, `${ctx.owner}:scan:${revision}`, onProgress, isCancelled, previous, seed)
      if (revision !== ctx.revision()) return false
      // Off screen now: the result waits in its cell for the next mount
      if (unmounted) return false
      if (!result) return stoppedScan(previous.length > 0)
      ended.value = null
      return await finishScan(revision, key, result, previous)
    } catch (failure) {
      if (revision !== ctx.revision()) return false
      error.value = errorText(failure)
      state.value = 'error'
      return false
    }
  }

  /** The last completed scan of these sources, on the shelves again (a remount). */
  function restoreCached(cached: NonNullable<typeof scanShelf.value>, revision: number) {
    // CHANGED (0.19.0): the saved matches on again (TMDB's worker may have matched more while the Video Club was away)
    const restored = restorePersistedTmdbMetadata(flattenLibraryExtras(copyItems(cached.items)), tmdb.shownRecords.value)
    items.value = bundleMovieExtras(tmdb.markMisses(restored.items).map(decorate))
    warnings.value = [...cached.warnings]
    truncated.value = cached.truncated
    state.value = 'ready'
    progress.value = null
    if (items.value.some(item => item.metadataSource === 'tmdb')) tmdb.noteRestored('cache')
    void covers.hydratePreferred(cached.videos, revision)
  }

  /**
   * 0.21.0: the scan's job ended without a result (its card's Stop): a first scan's finds stay on the shelves until the
   * next scan (nothing cached: the next open scans again); a rescan leaves the shelves it had.
   */
  function stoppedScan(hadShelves: boolean): boolean {
    if (!hadShelves && found.value) showFound(found.value.videos, true)
    found.value = null
    progress.value = null
    warnings.value = ['The scan was stopped: scan again to see every video.']
    state.value = 'ready'
    return false
  }

  /** Asks for a folder and adds it. Resolves with the folder added, or null. */
  async function addSource(): Promise<string | null> {
    const ui = sdk?.ui?.()
    if (!ui) return null
    const path = await ui.pickFolder({ title:tr('Add a media source'), startIn:sources.value[sources.value.length - 1], access:'read' })
    if (!path || sources.value.some(source => source.toLocaleLowerCase() === path.toLocaleLowerCase())) return null
    sources.value = [...sources.value, path]
    await persistSources()
    ctx.snack('source', tr('Added {folder}. Looking for videos now.', { folder: sourceLabel(path) }), 3200)
    return path
  }

  async function removeSource(path: string) {
    sources.value = sources.value.filter(source => source !== path)
    await persistSources()
  }

  return { state, progress, warnings, truncated, error, added, loadSources, loadHistory, scan, addSource, removeSource }
}

export type LibraryScan = ReturnType<typeof useLibraryScan>
