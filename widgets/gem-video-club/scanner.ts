import type { ListingEntry, ListingSnapshot, ListingSource, WidgetSdk } from 'gexplorer/widgets'
import { folderKey, parentFolderKey, type FolderDate, type IndexedFolder } from './scan-index.ts'

export const VIDEO_EXTENSIONS = ['mp4','m4v','mkv','avi','mov','wmv','webm','mpg','mpeg','ts','m2ts'] as const
export const COVER_EXTENSIONS = ['jpg','jpeg','png','webp'] as const

const videoExts = new Set(VIDEO_EXTENSIONS.map(ext => `.${ext}`))
const coverExts = new Set(COVER_EXTENSIONS.map(ext => `.${ext}`))
// `.ts` is both an MPEG transport-stream suffix and the standard TypeScript suffix.
// Only keep it when the host can identify actual media content.
const ambiguousVideoExts = new Set(['.ts'])

export type MediaProbe = {
  path: string
  durationMs?: number | null
  title?: string | null
  year?: number | null
  width?: number | null
  height?: number | null
}

export type ScannedVideo = {
  path: string
  name: string
  extension: string
  size: number | null
  modifiedAt: number | null
  sourceRoot: string
  coverPath?: string
  probe?: MediaProbe
}

export type ScanProgress = {
  /** NEW (0.25.0) 'check': the saved folders' dates being read (shown only when it takes a while) */
  phase: 'check' | 'folders' | 'metadata'
  folders: number
  /** folders: videos found so far; metadata: videos whose details were read. */
  videos: number
  /** metadata: how many videos there are to read. */
  total?: number
  current: string
}

export type ScanResult = {
  videos: ScannedVideo[]
  warnings: string[]
  truncated: boolean
  /** NEW (0.25.0): the folders, with their dates, for the next scan (scan-index.ts); absent: from an older version */
  folders?: IndexedFolder[]
  /** NEW (0.25.0): every folder listed (false: only those whose date changed) */
  full?: boolean
  /** NEW (0.25.0): how many folders were listed */
  listed?: number
}

/**
 * NEW (0.25.0): where an incremental scan starts (scan-index.ts diffFolders): the unchanged folders keep the previous
 * scan's videos, the changed ones are listed again (and any new folder under them).
 */
export type ScanSeed = { unchanged: IndexedFolder[]; changed: IndexedFolder[] }

function hasVideoEvidence(probe: MediaProbe | undefined): boolean {
  return !!probe && (
    (probe.durationMs != null && probe.durationMs > 0)
    || (probe.width != null && probe.width > 0)
    || (probe.height != null && probe.height > 0)
  )
}

/**
 * No cap on folders or videos (2026-10-26: the old 400 folders / 1,500 videos are gone). Junctions are
 * links, never followed, so a folder loop cannot happen; the depth limit is a last safety net.
 */
const MAX_DEPTH = 32
/** A folder's rows are read in pages of this many. */
const ROWS_PAGE = 1000
/** Media details are asked for this many files at a time. */
const DETAILS_BATCH = 100
/** NEW (0.25.0): folders' dates are asked for this many at a time (GEM Shell's files.dates: 1,000 a call at most) */
const DATES_BATCH = 1000

/** What identifies one version of a file: a changed size or date means it was replaced. */
export function videoFingerprint(video: Pick<ScannedVideo, 'size' | 'modifiedAt'>): string {
  return `${video.size ?? '?'}:${video.modifiedAt ?? '?'}`
}

function settled(source: ListingSource): Promise<ListingSnapshot> {
  return new Promise(resolve => {
    const current = source.snapshot()
    if (current.status !== 'loading') { resolve(current); return }
    const off = source.subscribe(snapshot => {
      if (snapshot.status !== 'loading') { off(); resolve(snapshot) }
    })
  })
}

/** What the scan lists (videos, covers and folders: the rest is left out by GEM Shell's filter). */
export const LISTED_EXTENSIONS: string[] = [...VIDEO_EXTENSIONS, ...COVER_EXTENSIONS]

/**
 * NEW (0.20.0): what the scan reads through: a folder's entries (videos, covers, folders) and the media details of
 * some files. sdkFolderPort is the page's (the SDK); scan-worker.ts's is GEM Shell's `files`.
 */
export interface FolderPort {
  list(path: string): Promise<ListingEntry[]>
  /** Missing: no media details (the widget has no Media capability). */
  mediaInfo?(paths: string[]): Promise<MediaProbe[]>
  /** NEW (0.25.0): folders' dates (GEM Shell's fsDates); missing (older GEM Shell): every scan lists every folder. */
  dates?(paths: string[]): Promise<FolderDate[]>
}

/** The page's FolderPort: GEM Shell's listings (consent asked when a folder is denied) and mediaInfo. */
export function sdkFolderPort(sdk: WidgetSdk, owner: string): FolderPort {
  let count = 0
  return {
    async list(path) {
      if (!sdk.openListing) throw new Error('The Read API is unavailable for this widget.')
      const source = sdk.openListing(path, {
        owner:`${owner}:${count++}`,
        autoRefresh:false,
        consent:true,
        sort:{ key:'name', dir:'asc', foldersFirst:true },
        filter:{ exts:LISTED_EXTENSIONS, showHidden:false },
      })
      try {
        const snapshot = await settled(source)
        if (snapshot.status !== 'ready') throw new Error(snapshot.error?.message || `Could not read ${path}`)
        const entries: ListingEntry[] = []
        for (let start = 0; start < snapshot.total; start += ROWS_PAGE) {
          entries.push(...await source.rows(start, Math.min(snapshot.total, start + ROWS_PAGE), snapshot.version))
        }
        return entries
      } finally {
        source.close()
      }
    },
    ...(sdk.mediaInfo ? { mediaInfo:(paths: string[]) => sdk.mediaInfo!(paths) as Promise<MediaProbe[]> } : {}),
    ...(sdk.fsDates ? { dates:(paths: string[]) => sdk.fsDates!(paths) } : {}),
  }
}

function fileStem(name: string): string {
  return name.replace(/\.[^.]+$/, '').toLocaleLowerCase()
}

export function chooseCover(videoName: string, images: ListingEntry[]): string | undefined {
  const stem = fileStem(videoName)
  const exact = images.find(image => fileStem(image.Name) === stem)
  if (exact) return exact.FullPath
  const conventional = images.find(image => /^(poster|cover|folder|front)$/i.test(fileStem(image.Name)))
  if (conventional) return conventional.FullPath
  return images.length === 1 ? images[0].FullPath : undefined
}

/** NEW (0.20.0): a scan's step: how far it is, and its result once done. */
export type ScanStep = { progress: ScanProgress; result?: ScanResult }

/**
 * NEW (0.20.0): the scan, a step at a time (scan-worker.ts runs it in a worker, a call per step: each well under GEM
 * Shell's 60 s a call, the progress shown between them). step(budgetMs) reads folders, then media details in batches,
 * until about <budgetMs> have passed; the step that finishes carries the result. Cancelled: it finishes at once.
 */
export function createVideoScan(
  port: FolderPort,
  roots: string[],
  /** The previous scan's videos: an unchanged file (same size and date) keeps its media details. */
  previous: ScannedVideo[] = [],
  onProgress?: (progress: ScanProgress) => void,
  /** NEW (0.25.0): only the changed folders listed (the unchanged ones keep <previous>'s videos); absent: all of them */
  seed?: ScanSeed,
) {
  const known = new Map(previous.filter(video => video.probe).map(video => [video.path.toLocaleLowerCase(), video]))
  /** modifiedAt undefined: not dated yet (dated in batches just before they're listed) */
  type Queued = { path: string; sourceRoot: string; depth: number; modifiedAt?: number | null }
  const queue: Queued[] = []
  const queued = new Set<string>()
  const seen = new Set<string>()
  const videos: ScannedVideo[] = []
  /** 0.25.0: the folders for the next scan's index */
  const indexed: IndexedFolder[] = []
  const enqueue = (item: Queued) => {
    const key = folderKey(item.path)
    if (queued.has(key) || seen.has(key)) return
    queued.add(key)
    queue.push(item)
  }
  if (seed) {
    // 0.25.0: the unchanged folders aren't listed: their videos (and media details) are the previous scan's
    const keep = new Set<string>()
    for (const folder of seed.unchanged) {
      const key = folderKey(folder.path)
      seen.add(key)
      keep.add(key)
      indexed.push({ ...folder })
    }
    for (const video of previous) {
      if (keep.has(parentFolderKey(video.path))) videos.push({ ...video, probe:video.probe ? { ...video.probe } : undefined })
    }
    for (const folder of seed.changed) enqueue({ path:folder.path, sourceRoot:folder.sourceRoot, depth:folder.depth, modifiedAt:folder.modifiedAt })
  }
  // A source not in the index (just added), or every source (a full scan)
  for (const root of roots) enqueue({ path:root, sourceRoot:root, depth:0 })
  const warnings: string[] = []
  let folders = 0
  let truncated = false
  let head = 0
  let unread: ScannedVideo[] | null = null
  let detailsAt = 0
  let result: ScanResult | null = null
  let progress: ScanProgress = { phase:'folders', folders:0, videos:0, current:roots[0] ?? '' }
  const report = (next: ScanProgress) => { progress = next; onProgress?.(next) }

  /**
   * 0.25.0: the dates of the next folders to list, read before they're listed (a change after that only makes the next
   * scan list them again). Without dates (older GEM Shell, or the call failed): null, listed again next time.
   */
  async function dateQueue(): Promise<void> {
    const batch: Queued[] = []
    for (let i = head; i < queue.length && batch.length < DATES_BATCH; i++) {
      if (queue[i].modifiedAt === undefined) batch.push(queue[i])
    }
    if (!port.dates) { for (const item of batch) item.modifiedAt = null; return }
    try {
      const dates = await port.dates(batch.map(item => item.path))
      const byKey = new Map(dates.map(date => [folderKey(date.path), date]))
      for (const item of batch) item.modifiedAt = byKey.get(folderKey(item.path))?.modified ?? null
    } catch {
      for (const item of batch) item.modifiedAt = null
    }
  }

  async function readFolder(): Promise<void> {
    if (queue[head].modifiedAt === undefined) await dateQueue()
    const next = queue[head++]
    const identity = folderKey(next.path)
    if (seen.has(identity)) return
    seen.add(identity)
    report({ phase:'folders', folders, videos:videos.length, current:next.path })
    const where = { path:next.path, sourceRoot:next.sourceRoot, depth:next.depth }
    try {
      const entries = await port.list(next.path)
      folders += 1
      indexed.push({ ...where, modifiedAt:next.modifiedAt ?? null })
      const images = entries.filter(entry => entry.Kind === 'file' && coverExts.has(entry.Ext.toLocaleLowerCase()))
      for (const entry of entries) {
        if (entry.Kind === 'dir') {
          if (next.depth < MAX_DEPTH) enqueue({ path:entry.FullPath, sourceRoot:next.sourceRoot, depth:next.depth + 1 })
          else truncated = true
        }
        if (entry.Kind !== 'file' || !videoExts.has(entry.Ext.toLocaleLowerCase())) continue
        videos.push({
          path:entry.FullPath,
          name:entry.Name,
          extension:entry.Ext.toLocaleLowerCase(),
          size:entry.Size,
          modifiedAt:entry.ModifiedAt,
          sourceRoot:next.sourceRoot,
          coverPath:chooseCover(entry.Name, images),
        })
      }
    } catch (error) {
      // 0.25.0: in the index with no date: listed again next time
      indexed.push({ ...where, modifiedAt:null })
      if (warnings.length < 8) warnings.push(`${next.path}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  /** The folders read: the unchanged files keep their details, the rest wait for theirs. */
  function sortUnread(): ScannedVideo[] {
    const out: ScannedVideo[] = []
    for (const video of videos) {
      const before = known.get(video.path.toLocaleLowerCase())
      if (before?.probe && videoFingerprint(before) === videoFingerprint(video)) video.probe = { ...before.probe }
      else out.push(video)
    }
    return port.mediaInfo ? out : []
  }

  async function readDetails(list: ScannedVideo[]): Promise<void> {
    const batch = list.slice(detailsAt, detailsAt + DETAILS_BATCH)
    report({ phase:'metadata', folders, videos:detailsAt, total:list.length, current:batch[0].path })
    detailsAt += batch.length
    try {
      const probes = await port.mediaInfo!(batch.map(video => video.path))
      const byPath = new Map(probes.map(probe => [probe.path.toLocaleLowerCase(), probe]))
      for (const video of batch) video.probe = byPath.get(video.path.toLocaleLowerCase())
    } catch (error) {
      if (warnings.length < 8) warnings.push(`Media details: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  function finish(): ScanResult {
    if (!unread) sortUnread()
    const accepted = videos.filter(video => !ambiguousVideoExts.has(video.extension) || hasVideoEvidence(video.probe))
    report({ phase:'metadata', folders, videos:accepted.length, total:accepted.length, current:'' })
    result = { videos:accepted, warnings, truncated, folders:indexed, full:!seed, listed:folders }
    return result
  }

  async function step(budgetMs = Infinity, isCancelled: () => boolean = () => false): Promise<ScanStep> {
    const until = Date.now() + budgetMs
    while (!result) {
      if (isCancelled()) { finish(); break }
      if (head < queue.length) await readFolder()
      else {
        unread ??= sortUnread()
        if (detailsAt < unread.length) await readDetails(unread)
        else { finish(); break }
      }
      if (Date.now() >= until) break
    }
    return result ? { progress, result } : { progress }
  }

  /** 0.21.0: the videos found so far (live: the scan adds to it), for the shelves while it goes */
  const found = (): readonly ScannedVideo[] => videos

  return { step, found }
}

export type VideoScan = ReturnType<typeof createVideoScan>

/** The whole scan on the page (as before 0.20.0): GEM Shell's listings and mediaInfo through the SDK. */
export async function scanVideoSources(
  sdk: WidgetSdk,
  roots: string[],
  owner: string,
  onProgress: (progress: ScanProgress) => void,
  isCancelled: () => boolean,
  /** The previous scan's videos: an unchanged file (same size and date) keeps its media details. */
  previous: ScannedVideo[] = [],
  /** NEW (0.25.0): only the changed folders listed */
  seed?: ScanSeed,
): Promise<ScanResult> {
  const scan = createVideoScan(sdkFolderPort(sdk, owner), roots, previous, onProgress, seed)
  const done = await scan.step(Infinity, isCancelled)
  return done.result!
}

export function videoMime(extension: string): string {
  const ext = extension.toLocaleLowerCase()
  if (ext === '.webm') return 'video/webm'
  if (ext === '.mov') return 'video/quicktime'
  if (ext === '.m4v') return 'video/x-m4v'
  if (ext === '.mpeg' || ext === '.mpg') return 'video/mpeg'
  if (ext === '.m2ts' || ext === '.ts') return 'video/mp2t'
  if (ext === '.avi') return 'video/x-msvideo'
  if (ext === '.wmv') return 'video/x-ms-wmv'
  if (ext === '.mkv') return 'video/x-matroska'
  return 'video/mp4'
}

export function imageMime(path: string): string {
  const ext = path.split('.').pop()?.toLocaleLowerCase()
  if (ext === 'png') return 'image/png'
  if (ext === 'webp') return 'image/webp'
  return 'image/jpeg'
}
