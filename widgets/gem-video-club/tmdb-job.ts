// widgets/media-library/tmdb-job.ts
//
// NEW (0.19.0, 2026-12-06, Guillaume: the libraries' jobs were sometimes missing off screen, sometimes doubled): TMDB
// matching runs in its job's worker (tmdb-worker.ts), one for the whole Video Club wherever it's placed (entry.ts:
// `jobs.tmdb`, `worker: 'tmdb'`, `scope: 'widget'`). What the page and the worker share: the job's params, the
// worker's messages, and the 'tmdb-metadata' document written as patches, so neither writer undoes the other.
import { t, num } from './words.ts'   // NEW (0.26.1, GEM Layer's V3)
import type { MovieItem } from './movie-types'
import type { PersistedTmdbMetadata, TmdbProgress } from './tmdb'

export const TMDB_JOB = 'tmdb'
export const TMDB_STATE_CELL = 'media-library.tmdb-state'
export const TMDB_PROGRESS_CELL = 'media-library.tmdb-progress'
export const TMDB_METADATA_STORE = 'tmdb-metadata'
/**
 * NEW (0.27.0, Guillaume: kept per language, "keyed by language"): the document of a TMDB language. English keeps
 * 'tmdb-metadata' (what was matched before); another language has its own ('tmdb-metadata-fr'): switching back and forth
 * asks nothing again.
 */
export function tmdbStoreName(language?: string): string {
  const short = (language || 'en-US').split('-')[0].toLowerCase()
  return short === 'en' ? TMDB_METADATA_STORE : `${TMDB_METADATA_STORE}-${short.replace(/[^a-z]/g, '')}`
}
/** 2: series in folders ("Season 1, Episode 01", "Show Season One (1999)", "Ep 05", show extras). */
export const PARSER_VERSION = 2

/**
 * The 'tmdb-metadata' document.
 * misses: paths TMDB was asked about without a match (not asked again by a scan; their extras stay grouped).
 * fingerprints: each matched or missed file's size and date when it was asked about: a replaced file is asked again.
 * parser: the file-name parser the misses were found with; a newer one (better at series) asks them once more.
 */
export type TmdbMetadataStore = {
  version:1
  records:Record<string,PersistedTmdbMetadata>
  misses?:string[]
  fingerprints?:Record<string,string>
  parser?:number
  /** NEW (0.24.0): when each record was fetched from TMDB (ms). TMDB's terms: nothing kept longer than 6 months. */
  askedAt?:Record<string,number>
}

/**
 * NEW (0.24.0, TMDB's API Terms of Use 1.C: "Cache, for longer than 6 months, any information obtained through or from
 * TMDB": not allowed). A record older than this (or saved before 0.24.0, its age unknown) is dropped when the document
 * is read: the title is asked again at the next scan. Records past REFRESH are asked again quietly before that.
 */
export const TMDB_KEEP_MS = 180 * 86_400_000
export const TMDB_REFRESH_MS = 150 * 86_400_000
/** How many aging titles one pass asks again (the rest at the next passes). */
export const TMDB_REFRESH_BATCH = 50

/** A change to the document: a record set (null: taken out), a miss noted (false: no longer), a file's fingerprint. */
export type TmdbPatch = {
  records?:Record<string,PersistedTmdbMetadata | null>
  misses?:Record<string,boolean>
  fingerprints?:Record<string,string>
  /** NEW (0.24.0): when the records set here were fetched (ms); none: now. */
  askedAt?:Record<string,number>
}

/** all: every title again ("Refresh matches"); new: the titles never looked up (after a scan). */
export type TmdbMode = 'all' | 'new'
/** The job's params: the titles to match (as TMDB should see them: earlier matches on, the user's edits off). */
export type TmdbParams = { mode:TmdbMode; items:MovieItem[]; language?:string }   // 0.27.0: language (TMDB's, en-US when none)
export type TmdbTotals = { matched:number; unmatched:number; failed:number }

/** What the worker tells the Video Club's copies on screen. */
export type TmdbMessage =
  | { t:'progress'; progress:TmdbProgress }
  | { t:'batch'; items:MovieItem[] }
  | { t:'outcome'; mode:TmdbMode; totals:TmdbTotals; stopped:boolean; error?:string }
  | { t:'finished' }

/** The card's title: "TMDB matches · 12 of 340". */
export function tmdbJobTitle(done: number, total: number): string {
  return t('TMDB matches · {done} of {total}', { done: num(Math.min(done, total)), total: num(total) })   // 0.26.1: in the language shown (English in the worker)
}

export function emptyTmdbStore(): TmdbMetadataStore {
  return { version:1, records:{}, misses:[], fingerprints:{}, parser:PARSER_VERSION, askedAt:{} }
}

/** The document as read: a missing or odd one is empty; misses found by an older parser are dropped (asked again). */
// CHANGED (0.24.0): records older than TMDB_KEEP_MS, or with no date (saved before 0.24.0), are left out (asked again)
export function readTmdbStore(saved: unknown, now = Date.now()): TmdbMetadataStore {
  const doc = saved as Partial<TmdbMetadataStore> | null | undefined
  if (doc?.version !== 1) return emptyTmdbStore()
  const savedAt = doc.askedAt && typeof doc.askedAt === 'object' ? doc.askedAt : {}
  const records: Record<string,PersistedTmdbMetadata> = {}
  const askedAt: Record<string,number> = {}
  for (const [path, record] of Object.entries(doc.records && typeof doc.records === 'object' ? doc.records : {})) {
    const at = savedAt[path]
    if (!record || typeof at !== 'number' || !(now - at <= TMDB_KEEP_MS)) continue
    records[path] = record
    askedAt[path] = at
  }
  return {
    version:1,
    records,
    misses:Array.isArray(doc.misses) && doc.parser === PARSER_VERSION ? doc.misses.filter(path => typeof path === 'string') : [],
    fingerprints:doc.fingerprints && typeof doc.fingerprints === 'object' ? { ...doc.fingerprints } : {},
    parser:PARSER_VERSION,
    askedAt,
  }
}

/** NEW (0.24.0): the records past TMDB_REFRESH_MS (oldest first): asked again quietly, before TMDB_KEEP_MS drops them. */
export function agingTmdbPaths(askedAt: Record<string,number> | undefined, now = Date.now()): string[] {
  return Object.entries(askedAt ?? {}).filter(([, at]) => now - at > TMDB_REFRESH_MS).sort((a, b) => a[1] - b[1]).map(([path]) => path)
}

/** The document with the patch on it (a new object; `doc` is left as it was). */
export function applyTmdbPatch(doc: TmdbMetadataStore, patch: TmdbPatch): TmdbMetadataStore {
  const records = { ...doc.records }
  const askedAt = { ...doc.askedAt }
  const now = Date.now()
  for (const [path, record] of Object.entries(patch.records ?? {})) {
    if (record) { records[path] = record; askedAt[path] = patch.askedAt?.[path] ?? now }
    else { delete records[path]; delete askedAt[path] }
  }
  const misses = new Set(doc.misses ?? [])
  for (const [path, missed] of Object.entries(patch.misses ?? {})) {
    if (missed) misses.add(path)
    else misses.delete(path)
  }
  return { version:1, records, misses:[...misses], fingerprints:{ ...doc.fingerprints, ...patch.fingerprints }, parser:PARSER_VERSION, askedAt }
}

/** Two patches as one (`later` wins where both say something). */
export function mergeTmdbPatches(earlier: TmdbPatch, later: TmdbPatch): TmdbPatch {
  return {
    records:{ ...earlier.records, ...later.records },
    misses:{ ...earlier.misses, ...later.misses },
    fingerprints:{ ...earlier.fingerprints, ...later.fingerprints },
    askedAt:{ ...earlier.askedAt, ...later.askedAt },
  }
}

export function tmdbPatchSize(patch: TmdbPatch): number {
  return Object.keys(patch.records ?? {}).length + Object.keys(patch.misses ?? {}).length + Object.keys(patch.fingerprints ?? {}).length
}

/**
 * What a match (or a miss) changes: the record of each title matched, and which paths TMDB did or didn't recognize.
 * Titles not asked (stopped before them, or failing) change nothing.
 */
export function patchOfResults(items: MovieItem[], record: (item: MovieItem) => PersistedTmdbMetadata | undefined): TmdbPatch {
  const records: Record<string,PersistedTmdbMetadata> = {}
  const misses: Record<string,boolean> = {}
  const askedAt: Record<string,number> = {}
  const now = Date.now()
  for (const item of items) {
    if (!item.path || !item.tmdbMatchAttempted) continue
    const metadata = record(item)
    if (metadata) { records[item.path] = metadata; askedAt[item.path] = now }
    misses[item.path] = item.tmdbId == null
  }
  return { records, misses, askedAt }
}

/** Where the documents are: sdk.configRead / configWrite on the page, the store relay in the worker. */
export type TmdbStorePort = {
  configRead<T>(name: string): Promise<T | null>
  configWrite(name: string, data: unknown): Promise<unknown>
}

/** Saves a patch: read, patched, written (only what it changes; another writer's changes stay). */
export async function saveTmdbPatch(port: TmdbStorePort, patch: TmdbPatch, language?: string): Promise<TmdbMetadataStore> {   // 0.27.0: its language's document
  const name = tmdbStoreName(language)
  const next = applyTmdbPatch(readTmdbStore(await port.configRead<TmdbMetadataStore>(name)), patch)
  await port.configWrite(name, next)
  return next
}

/**
 * Another request for the run going on: one more pass after it. Both together: every title again if either asks,
 * the titles of both (the newer copy of a title wins).
 */
export function queueTmdbParams(queued: TmdbParams | null, next: TmdbParams): TmdbParams {
  if (!queued) return next
  const byPath = new Map<string,MovieItem>()
  for (const item of [...queued.items, ...next.items]) byPath.set(item.path ?? item.id, item)
  return { mode:queued.mode === 'all' || next.mode === 'all' ? 'all' : 'new', items:[...byPath.values()], language:next.language ?? queued.language }
}
