// widgets/media-library/movie-types.ts
//
// What only the Video Club's titles have (2026-10-31, library-ui 2.0.0): the shared item (LibraryItem) plus runtime,
// rating, scene previews, watch progress, series and episodes, extras and TMDB. Moved here from shared/library-ui,
// unchanged; the helpers below too (formatRuntime, formatCue, extraDisplayName).
import { t, words } from './words.ts'   // NEW (0.26.0, GEM Layer's V3; .ts: its tests run in plain Node)
import type { LibraryItem, LibraryShelf } from '@shared/library-ui'

export type LibraryPreviewCue = {
  label: string
  seconds: number
  tone: string
}

export type MovieItem = LibraryItem & {
  runtimeMinutes: number
  rating: string
  previews: LibraryPreviewCue[]
  /** How far into it the user stopped (0..1), when it can be resumed. */
  progress?: number
  /** Where Resume starts, in seconds. */
  resumeSeconds?: number
  /** Played to the end. */
  watched?: boolean
  /** When it was last played (ms since 1970). */
  lastWatchedAt?: number
  mimeType?: string
  resolution?: string
  mediaKind?: 'movie' | 'episode'
  seriesTitle?: string
  seasonNumber?: number
  episodeNumber?: number
  /** Local title candidates used when an optional metadata provider cannot match the display title. */
  metadataSearchTitles?: string[]
  /** A movie's last resort: titles its folders give, searched when its file name finds nothing. */
  folderSearchTitles?: string[]
  /** In an extras folder: the folder it belongs to (its titles list it among their extras; never asked of TMDB). */
  extraOf?: string
  metadataSource?: 'tmdb'
  tmdbId?: number
  tmdbType?: 'movie' | 'tv'
  tmdbPosterPath?: string
  tmdbStillPath?: string
  previewImageSrc?: string
  tmdbRating?: number
  /** The TMDB collection (sequels, a franchise) this movie belongs to. */
  tmdbCollectionId?: number
  tmdbCollectionName?: string
  /** TMDB was queried for this file, whether or not it produced an accepted title match. */
  tmdbMatchAttempted?: boolean
  /** Extras of this title: unmatched videos beside it, and its folder's extras folders. */
  extras?: MovieItem[]
}

/** NEW (0.26.1) genre: a genre shelf's genre (English, the data); its title is shown in the language. */
export type MovieShelf = LibraryShelf<MovieItem> & { genre?: string }

export function formatRuntime(minutes: number): string {
  if (!minutes) return t('Runtime unknown')
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return hours ? t('{hours}h {minutes}m', { hours, minutes: remaining }) : t('{minutes}m', { minutes: remaining })   // 0.26.0: « 1 h 58 min »
}

export function formatCue(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

const EXTRA_SUFFIX_WORDS: Record<string, string> = {
  // CHANGED (0.26.0): in English (words), translated where chosen (extraDisplayName)
  behindthescenes:words('Behind the scenes'), deleted:words('Deleted scene'), deletedscene:'Deleted scene', deletedscenes:words('Deleted scenes'),
  featurette:words('Featurette'), interview:words('Interview'), scene:words('Scene'), short:words('Short'), trailer:words('Trailer'), teaser:words('Teaser'),
  other:words('Extra'), extra:'Extra', sample:words('Sample'),
}

function wordsOf(value: string): string {
  return value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * A short name for an extra of `movieTitle`: its file name, readable, without the movie's title (and
 * its year) when they start or end it: "Heat (1995) - The Making of" -> "The Making of",
 * "Heat-trailer" -> "Trailer". The whole name stays when nothing else would be left.
 */
export function extraDisplayName(extra: Pick<LibraryItem, 'title' | 'path'>, movieTitle: string): string {
  const stem = (extra.path?.split(/[\\/]/).pop() ?? extra.title).replace(/\.[^.]+$/, '')
  const readable = stem.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim()
  const title = wordsOf(movieTitle)
  let name = readable
  if (title) {
    const tokens = readable.split(' ')
    const titleWords = title.split(' ')
    const year = /^[([]?(?:19|20)\d{2}[)\]]?$/
    const separator = /^[-:–—|,]+$/
    // Leading: the title's words, then a year or separators.
    if (tokens.length > titleWords.length && wordsOf(tokens.slice(0, titleWords.length).join(' ')) === title) {
      let rest = tokens.slice(titleWords.length)
      while (rest.length && (year.test(rest[0]) || separator.test(rest[0]))) rest = rest.slice(1)
      if (rest.length) name = rest.join(' ')
    } else if (tokens.length > titleWords.length && wordsOf(tokens.slice(-titleWords.length).join(' ')) === title) {
      let rest = tokens.slice(0, -titleWords.length)
      while (rest.length && (year.test(rest[rest.length - 1]) || separator.test(rest[rest.length - 1]))) rest = rest.slice(0, -1)
      if (rest.length) name = rest.join(' ')
    }
    // "Heat-trailer" (no space before the dash): the title glued to a Plex suffix.
    const glued = readable.match(/^(.+?)\s*-\s*([a-z]+)$/i)
    if (glued && wordsOf(glued[1]).replace(/\s*(?:19|20)\d{2}$/, '') === title && EXTRA_SUFFIX_WORDS[glued[2].toLocaleLowerCase()]) {
      name = t(EXTRA_SUFFIX_WORDS[glued[2].toLocaleLowerCase()])
    }
  }
  const suffix = EXTRA_SUFFIX_WORDS[name.replace(/^-+/, '').toLocaleLowerCase()]
  if (suffix) name = t(suffix)
  name = name.replace(/^[-:–—|,\s]+|[-:–—|,\s]+$/g, '')
  return name ? name.charAt(0).toLocaleUpperCase() + name.slice(1) : readable
}
