// widgets/gem-video-club/scan-index.ts
//
// NEW (0.25.0, 2026-12-23, Guillaume: "the whole library is rescanned every time... ideally we'd keep a diff track and
// only rescan what's necessary"): the last scan, kept in the Video Club's documents ('scan-index', per owner): the
// folders it listed with their modified dates, and the videos it found. At the next start the shelves come from it at
// once; then the folders' dates are read in one call (GEM Shell's fsDates) and only the folders whose date changed are
// listed again, with any new folders under them (scanner.ts, its `seed`). Unchanged folders keep their videos and their
// media details.
//
// A folder's date changes when an entry is added, removed or renamed in it, not when a file inside is overwritten in
// place, and some network drives don't keep it: a full scan still runs once a day (FULL_SCAN_MS), and ⚙ ▸ Scan again
// is always a full one.
import type { WidgetSdk } from 'gexplorer/widgets'
import type { MediaProbe, ScannedVideo } from './scanner'

export const SCAN_INDEX_STORE = 'scan-index'
/** A full scan at most this long after the last one (the folders' dates miss files overwritten in place) */
export const FULL_SCAN_MS = 24 * 60 * 60 * 1000

/** A folder the scan listed. modifiedAt: its date read just before it was listed; null: list it again next time. */
export type IndexedFolder = { path: string; modifiedAt: number | null; sourceRoot: string; depth: number }
/** What GEM Shell's fsDates says of a folder (exists null: it couldn't tell) */
export type FolderDate = { path: string; exists: boolean | null; isDir?: boolean; modified: number | null }

export type ScanIndex = {
  /** When the last full scan ended (Unix ms) */
  fullAt: number
  savedAt: number
  folders: IndexedFolder[]
  videos: ScannedVideo[]
  warnings: string[]
  truncated: boolean
}
type ScanIndexStore = { version: 1; byOwner: Record<string, ScanIndex> }
type ConfigStorage = Pick<WidgetSdk, 'configRead' | 'configWrite'>

/** A folder's identity: no trailing separator, any case ("D:\" and "D:" are the same) */
export function folderKey(path: string): string {
  return path.replace(/[\\/]+$/, '').toLocaleLowerCase()
}

/** The identity of the folder holding <path> */
export function parentFolderKey(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, '')
  const cut = Math.max(trimmed.lastIndexOf('\\'), trimmed.lastIndexOf('/'))
  return cut < 0 ? '' : folderKey(trimmed.slice(0, cut))
}

export type FolderDiff = {
  /** Same date: not listed again (their videos kept) */
  unchanged: IndexedFolder[]
  /** Another date, or none known: listed again (with the date just read) */
  changed: IndexedFolder[]
  /** Not there any more (or no longer a folder): their videos go */
  gone: IndexedFolder[]
}

/** The indexed folders against their dates now. */
export function diffFolders(folders: IndexedFolder[], dates: FolderDate[]): FolderDiff {
  const byKey = new Map(dates.map(date => [folderKey(date.path), date]))
  const diff: FolderDiff = { unchanged:[], changed:[], gone:[] }
  for (const folder of folders) {
    const now = byKey.get(folderKey(folder.path))
    if (!now || now.exists === null) diff.changed.push({ ...folder, modifiedAt:null })
    else if (now.exists === false || now.isDir === false) diff.gone.push(folder)
    else if (folder.modifiedAt == null || now.modified == null || now.modified !== folder.modifiedAt) diff.changed.push({ ...folder, modifiedAt:now.modified })
    else diff.unchanged.push(folder)
  }
  return diff
}

/** Nothing to list: every folder the same, and each source's own folder among them. */
export function nothingChanged(diff: FolderDiff, roots: string[]): boolean {
  if (diff.changed.length || diff.gone.length) return false
  const tops = new Set(diff.unchanged.filter(folder => folder.depth === 0).map(folder => folderKey(folder.path)))
  return roots.every(root => tops.has(folderKey(root)))
}

/** Time for a full scan: none for a day (or the clock went back). */
export function needsFullScan(index: ScanIndex, now: number): boolean {
  return now - index.fullAt >= FULL_SCAN_MS || index.fullAt > now + 60_000
}

/** The index's part under <roots> (a source removed: its folders and videos left out); null: nothing there. */
export function indexFor(index: ScanIndex | null, roots: string[]): ScanIndex | null {
  if (!index) return null
  const keys = new Set(roots.map(folderKey))
  const folders = index.folders.filter(folder => keys.has(folderKey(folder.sourceRoot)))
  if (!folders.length) return null
  return { ...index, folders, videos:index.videos.filter(video => keys.has(folderKey(video.sourceRoot))) }
}

const num = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null
const str = (value: unknown): string | null => typeof value === 'string' && value ? value : null

function cleanProbe(raw: unknown, path: string): MediaProbe | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const p = raw as Record<string, unknown>
  return {
    path,
    durationMs:num(p.durationMs),
    title:typeof p.title === 'string' ? p.title : null,
    year:num(p.year),
    width:num(p.width),
    height:num(p.height),
  }
}

function cleanVideo(raw: unknown): ScannedVideo | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Record<string, unknown>
  const path = str(v.path), name = str(v.name), extension = str(v.extension), sourceRoot = str(v.sourceRoot)
  if (!path || !name || !extension || !sourceRoot) return null
  const video: ScannedVideo = { path, name, extension, size:num(v.size), modifiedAt:num(v.modifiedAt), sourceRoot }
  const cover = str(v.coverPath)
  if (cover) video.coverPath = cover
  const probe = cleanProbe(v.probe, path)
  if (probe) video.probe = probe
  return video
}

function cleanFolder(raw: unknown): IndexedFolder | null {
  if (!raw || typeof raw !== 'object') return null
  const f = raw as Record<string, unknown>
  const path = str(f.path), sourceRoot = str(f.sourceRoot), depth = num(f.depth)
  if (!path || !sourceRoot || depth == null || depth < 0) return null
  return { path, modifiedAt:num(f.modifiedAt), sourceRoot, depth:Math.floor(depth) }
}

/** A saved index, checked (anything unexpected left out); null: none usable. */
export function cleanScanIndex(raw: unknown): ScanIndex | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const fullAt = num(r.fullAt), savedAt = num(r.savedAt)
  if (fullAt == null || !Array.isArray(r.folders) || !Array.isArray(r.videos)) return null
  const folders = r.folders.map(cleanFolder).filter((f): f is IndexedFolder => !!f)
  if (!folders.length) return null
  return {
    fullAt,
    savedAt:savedAt ?? fullAt,
    folders,
    videos:r.videos.map(cleanVideo).filter((v): v is ScannedVideo => !!v),
    warnings:Array.isArray(r.warnings) ? r.warnings.filter((w): w is string => typeof w === 'string').slice(0, 8) : [],
    truncated:r.truncated === true,
  }
}

export async function loadScanIndex(storage: ConfigStorage | undefined, owner: string): Promise<ScanIndex | null> {
  if (!storage?.configRead) return null
  const saved = await storage.configRead<ScanIndexStore>(SCAN_INDEX_STORE)
  return saved?.version === 1 && saved.byOwner && typeof saved.byOwner === 'object' ? cleanScanIndex(saved.byOwner[owner]) : null
}

export async function saveScanIndex(storage: ConfigStorage | undefined, owner: string, index: ScanIndex): Promise<void> {
  if (!storage?.configWrite) return
  const saved = storage.configRead ? await storage.configRead<ScanIndexStore>(SCAN_INDEX_STORE) : null
  const others = saved?.version === 1 && saved.byOwner && typeof saved.byOwner === 'object' ? saved.byOwner : {}
  await storage.configWrite(SCAN_INDEX_STORE, { version:1, byOwner:{ ...others, [owner]:index } } satisfies ScanIndexStore)
}
