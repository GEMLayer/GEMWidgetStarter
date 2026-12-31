// The daily serial (0.18.0, design batch B: "one instalment a day of a public-domain novel from Project Gutenberg: a
// curated list of book ids shipped with the Bugle, each text fetched once and kept").
//
// Project Gutenberg's terms: its site is "for human users only" (automated access is blocked); downloads go to a
// mirror. So each book is fetched ONCE, from PGLAF's mirror (gutenberg.pglaf.org, laid out <digits>/<n>/), and kept
// (serial-v1): its HTML edition when it can be read (it has the book's illustrations), else its plain text. Its
// licence header and footer are left out (Gutenberg's text is public domain in the U.S.; citing Project Gutenberg as
// the source is always fine, their permissions page says: the page does).
//
// A book is cut into instalments of about 1,500 words (a chapter starts a new one when the one before has 600). The
// reader's instalment is the number of days since the book started (a missed day waits: earlier instalments stay
// readable); the day after its last, the next book on the list starts. 0.30.0: the list of the language the sources
// are asked in (SERIAL_SHELVES: French books in French), each language's serial kept apart (serial-v1-fr). Long paragraphs are split at sentence ends,
// so the page flow can lay any of them over pages (flow.ts: a Bugle page never scrolls).

import { t as tr } from './words.ts'   // NEW (0.29.0, GEM Layer's V3; .ts: its tests run in plain Node)
import { perLanguage } from './languages.ts'   // NEW (0.30.0: a serial per language)
export type SerialBook = { id: number; title: string; author: string }

/** The list, in order. December first: A Christmas Carol, which ends near Christmas at an instalment a day. */
export const SERIAL_BOOKS: readonly SerialBook[] = [
  { id: 46, title: 'A Christmas Carol', author: 'Charles Dickens' },
  { id: 1661, title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle' },
  { id: 35, title: 'The Time Machine', author: 'H. G. Wells' },
  { id: 120, title: 'Treasure Island', author: 'Robert Louis Stevenson' },
  { id: 11, title: 'Alice’s Adventures in Wonderland', author: 'Lewis Carroll' },
  { id: 1342, title: 'Pride and Prejudice', author: 'Jane Austen' },
  { id: 43, title: 'The Strange Case of Dr. Jekyll and Mr. Hyde', author: 'Robert Louis Stevenson' },
  { id: 103, title: 'Around the World in Eighty Days', author: 'Jules Verne' },
  { id: 2852, title: 'The Hound of the Baskervilles', author: 'Arthur Conan Doyle' },
  { id: 84, title: 'Frankenstein', author: 'Mary Wollstonecraft Shelley' },
  { id: 36, title: 'The War of the Worlds', author: 'H. G. Wells' },
  { id: 215, title: 'The Call of the Wild', author: 'Jack London' },
  { id: 74, title: 'The Adventures of Tom Sawyer', author: 'Mark Twain' },
  { id: 174, title: 'The Picture of Dorian Gray', author: 'Oscar Wilde' },
  { id: 345, title: 'Dracula', author: 'Bram Stoker' },
  { id: 98, title: 'A Tale of Two Cities', author: 'Charles Dickens' },
]

/**
 * NEW (0.30.0): a shelf per language the sources are asked in (languages.ts), English where a language has none. Each
 * book a Project Gutenberg number checked on gutenberg.org (its page says Language: French), in its original language,
 * never a translation of the English shelf.
 */
export const SERIAL_SHELVES: Readonly<Record<string, readonly SerialBook[]>> = {
  en: SERIAL_BOOKS,
  fr: [
    { id: 32854, title: 'Arsène Lupin, gentleman-cambrioleur', author: 'Maurice Leblanc' },
    { id: 46541, title: 'Le Tour du monde en quatre-vingts jours', author: 'Jules Verne' },
    { id: 4791, title: 'Voyage au centre de la Terre', author: 'Jules Verne' },
    { id: 62215, title: 'Le Fantôme de l’Opéra', author: 'Gaston Leroux' },
    { id: 4650, title: 'Candide, ou l’optimisme', author: 'Voltaire' },
    { id: 5781, title: 'Le Grand Meaulnes', author: 'Alain-Fournier' },
    { id: 54873, title: 'Vingt mille lieues sous les mers', author: 'Jules Verne' },
    { id: 13951, title: 'Les Trois Mousquetaires', author: 'Alexandre Dumas' },
  ],
}

/** The shelf read in <lang> (English where it has none). */
export function serialBooks(lang = 'en'): readonly SerialBook[] {
  return SERIAL_SHELVES[lang] ?? SERIAL_BOOKS
}

/** p: a paragraph; c: one carried on (a long paragraph's next part: no indent); h: a heading; img: an illustration */
export type SerialPiece = { k: 'p' | 'c' | 'h' | 'img'; t: string; src?: string }
export type SerialDoc = {
  version: 1
  /** its place in its language's shelf (serialBooks(lang); SERIAL_BOOKS in English) */
  book: number
  /** 0.30.0: the shelf's language (none before: English) */
  lang?: string
  id: number
  title: string
  author: string
  /** YYYY-MM-DD: instalment 1's day */
  startedOn: string
  pieces: SerialPiece[]
  /** where each instalment starts (an index in pieces) */
  cuts: number[]
  edition: 'html' | 'text'
}

export const SERIAL_DOCUMENT = 'serial-v1'
const MIRROR = 'https://gutenberg.pglaf.org'
const TARGET_WORDS = 1500
const CHAPTER_AFTER = 600
const PIECE_WORDS = 110
const PICTURE_WORDS = 150

/** The book's folder on the mirror: its number's digits but the last as folders, then the number (1-9: 0/<n>). */
export function mirrorFolder(id: number): string {
  const s = String(id)
  const dirs = s.length === 1 ? ['0'] : s.slice(0, -1).split('')
  return `${MIRROR}/${[...dirs, s].join('/')}`
}
export const htmlUrl = (id: number) => `${mirrorFolder(id)}/${id}-h/${id}-h.htm`
export const textUrls = (id: number) => [`${mirrorFolder(id)}/${id}-0.txt`, `${mirrorFolder(id)}/${id}.txt`]

const words = (text: string) => text.split(/\s+/).filter(Boolean).length
const clean = (text: string) => text.replace(/\s+/g, ' ').replace(/_/g, '').trim()

/** A heading's look: "CHAPTER IV.", "STAVE I.", "Chapter 2: …", "IV.", a short line in capitals. */
export function looksLikeHeading(text: string): boolean {
  const t = text.trim()
  if (!t || t.length > 90) return false
  // 0.30.0: and French books' (« CHAPITRE PREMIER », « PREMIÈRE PARTIE », « Livre II »)
  if (/^(chapter|stave|book|part|volume|letter|adventure|chapitre|livre|partie|tome|lettre)(?![\p{L}])/iu.test(t)) return true
  if (/^(premi[eè]re|deuxi[eè]me|troisi[eè]me|seconde|quatri[eè]me|derni[eè]re) partie\b/i.test(t)) return true
  if (/^[IVXLC]+\.?$/.test(t)) return true
  // a short line in capitals ("MARLEY'S GHOST"; 0.30.0: accented letters count, « L'ÉTÉ »)
  return t.length <= 60 && /\p{Lu}{3}/u.test(t) && !/\p{Ll}/u.test(t)
}

/** A long paragraph in parts of about PIECE_WORDS, cut at sentence ends (the first a p, the rest c). */
export function splitParagraph(text: string): SerialPiece[] {
  if (words(text) <= PIECE_WORDS * 1.3) return [{ k: 'p', t: text }]
  const sentences = text.match(/[^.!?]+(?:[.!?]+(?:[\s\u00a0]*»)?["”’)\]]*|$)\s*/g) ?? [text]
  const out: SerialPiece[] = []
  let buf = ''
  for (const s of sentences) {
    if (buf && words(buf) + words(s) > PIECE_WORDS) { out.push({ k: out.length ? 'c' : 'p', t: buf.trim() }); buf = '' }
    buf += s
  }
  if (buf.trim()) out.push({ k: out.length ? 'c' : 'p', t: buf.trim() })
  return out
}

/** The story itself: from the first heading followed by a real paragraph (title page and contents left out). */
export function storyStart(pieces: readonly SerialPiece[]): number {
  for (let i = 0; i < pieces.length - 1; i++) {
    if (pieces[i].k !== 'h') continue
    const next = pieces.slice(i + 1, i + 4).find(p => p.k !== 'img')
    if (next && next.k === 'p' && next.t.length >= 150) return i
  }
  return 0
}

/** The pieces of a book's plain text (between Gutenberg's START and END lines). */
export function piecesFromText(raw: string): SerialPiece[] {
  const text = raw.replace(/\r\n?/g, '\n')
  const start = /^\*\*\* ?START OF (?:THE|THIS) PROJECT GUTENBERG E?BOOK[^\n]*$/im.exec(text)
  const end = /^\*\*\* ?END OF (?:THE|THIS) PROJECT GUTENBERG E?BOOK[^\n]*$/im.exec(text)
  if (!start) throw new Error(tr('This text isn’t a Project Gutenberg book.'))
  const body = text.slice(start.index + start[0].length, end && end.index > start.index ? end.index : undefined)
  const pieces: SerialPiece[] = []
  for (const block of body.split(/\n\s*\n/)) {
    const t = clean(block)
    if (!t || /^\[?illustration/i.test(t) || /^[*\s.·]+$/.test(t)) continue
    if (looksLikeHeading(t)) pieces.push({ k: 'h', t })
    else pieces.push(...splitParagraph(t))
  }
  return pieces.slice(storyStart(pieces))
}

/**
 * The pieces of a book's HTML edition (a parsed document): its paragraphs, headings and illustrations (each with its
 * caption), the licence's sections (pg-header, pg-footer, pg-boilerplate) and tables (contents) left out.
 */
export function piecesFromHtml(doc: Document, base: string): SerialPiece[] {
  doc.querySelectorAll('#pg-header, #pg-footer, .pg-boilerplate, table, .toc, style, script').forEach(el => el.remove())
  // a line break is a space ("STAVE I.<br>MARLEY'S GHOST." reads "STAVE I. MARLEY'S GHOST.")
  doc.querySelectorAll('br').forEach(br => br.replaceWith(' '))
  const pieces: SerialPiece[] = []
  const seen = new Set<Element>()
  for (const el of Array.from(doc.body?.querySelectorAll('h1, h2, h3, h4, p, img') ?? [])) {
    if (seen.has(el) || el.closest('#pg-header, #pg-footer')) continue
    if (el.tagName === 'IMG') {
      const src = el.getAttribute('src')
      if (!src || /\.(?:svg)$/i.test(src)) continue
      // its caption: in the illustration's own box (Gutenberg's figcenter / figleft / figright, a figure), never a
      // chapter's paragraph
      const holder = el.closest('figure, .figcenter, .figleft, .figright, .figure, .illustration, .image, .fig')
      const found = holder?.querySelector('figcaption, .caption') ?? holder?.querySelector('p') ?? null
      const caption = found && (found.textContent ?? '').length <= 240 ? found : null
      if (caption) seen.add(caption)
      let url = ''
      try { url = new URL(src, base).href } catch { continue }
      if (!url.startsWith(`${MIRROR}/`)) continue
      pieces.push({ k: 'img', t: clean(caption?.textContent ?? el.getAttribute('alt') ?? ''), src: url })
      continue
    }
    const t = clean(el.textContent ?? '')
    if (!t || /^[*\s.·]+$/.test(t)) continue
    if (/^H[1-4]$/.test(el.tagName)) pieces.push({ k: 'h', t: t.slice(0, 120) })
    else if (looksLikeHeading(t)) pieces.push({ k: 'h', t })
    else pieces.push(...splitParagraph(t))
  }
  // An older edition keeps its licence in plain paragraphs: only what's between its START and END lines
  const startAt = pieces.findIndex(p => /\*\*\* ?START OF (?:THE|THIS) PROJECT GUTENBERG/i.test(p.t))
  const endAt = pieces.findIndex(p => /\*\*\* ?END OF (?:THE|THIS) PROJECT GUTENBERG|^End of (?:the )?Project Gutenberg/i.test(p.t))
  const body = pieces.slice(startAt >= 0 ? startAt + 1 : 0, endAt > startAt ? endAt : undefined)
  return body.slice(storyStart(body))
}

/** Where each instalment starts: about TARGET_WORDS each, a chapter starting a new one; a short last one joins the one before. */
export function instalments(pieces: readonly SerialPiece[]): number[] {
  const cuts: number[] = pieces.length ? [0] : []
  let count = 0
  pieces.forEach((piece, i) => {
    if (i > 0 && ((piece.k === 'h' && count >= CHAPTER_AFTER) || (piece.k === 'p' && count >= TARGET_WORDS))) {
      // a heading's illustration before it goes with it
      let at = i
      while (at - 1 > cuts[cuts.length - 1] && pieces[at - 1].k === 'img' && pieces[at].k === 'h') at--
      cuts.push(at)
      count = 0
    }
    count += piece.k === 'img' ? PICTURE_WORDS : words(piece.t)
  })
  // a last instalment under a third of one joins the one before
  if (cuts.length > 1) {
    const lastWords = pieces.slice(cuts[cuts.length - 1]).reduce((n, p) => n + (p.k === 'img' ? PICTURE_WORDS : words(p.t)), 0)
    if (lastWords < TARGET_WORDS / 3) cuts.pop()
  }
  return cuts
}

/** Days from <from> to <to> (YYYY-MM-DD), whole days. */
export function daysBetween(from: string, to: string): number {
  const ms = (key: string) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, (m || 1) - 1, d || 1) }
  return Math.round((ms(to) - ms(from)) / 86_400_000)
}

/** Today's instalment (0-based), or -1 when the book is over (the next one starts). */
export function todaysInstalment(doc: SerialDoc, dateKey: string): number {
  const day = Math.max(0, daysBetween(doc.startedOn, dateKey))
  return day < doc.cuts.length ? day : -1
}

export function instalmentPieces(doc: SerialDoc, index: number): SerialPiece[] {
  const from = doc.cuts[index] ?? 0
  const to = doc.cuts[index + 1] ?? doc.pieces.length
  return doc.pieces.slice(from, to)
}

export function nextBook(doc: SerialDoc | undefined, lang = 'en'): number {
  const shelf = serialBooks(lang)
  // 0.30.0: a book from another language's shelf starts this shelf over
  return doc && (doc.lang ?? 'en') === lang ? (doc.book + 1) % shelf.length : 0
}

/** A book made into a serial starting on <dateKey>. Throws when it has nothing to read. */
/**
 * 0.30.1: a text read in the wrong encoding: its accents came as "?" diamonds (U+FFFD). A French book in ISO-8859-1
 * on the mirror read as UTF-8 by GEM Layer before its fix (2026-12-31, Net/BodyText.cs). Never kept.
 */
export function garbled(pieces: readonly SerialPiece[]): boolean {
  let bad = 0
  for (const p of pieces) for (const ch of p.t) if (ch === '\uFFFD' && ++bad >= 10) return true
  return false
}

export function makeSerial(book: number, pieces: SerialPiece[], dateKey: string, edition: SerialDoc['edition'], lang = 'en'): SerialDoc {
  const b = serialBooks(lang)[book]
  if (pieces.filter(p => p.k === 'p').length < 20 || garbled(pieces)) throw new Error(tr('{title} couldn’t be read.', { title: b.title }))
  return { version: 1, book, id: b.id, title: b.title, author: b.author, startedOn: dateKey, pieces, cuts: instalments(pieces), edition, ...(lang === 'en' ? {} : { lang }) }
}

/** 0.30.0: a serial per language (serial-v1 in English, serial-v1-fr…): each language's book carries on where it was. */
export async function loadSerial(read?: <T = any>(name: string) => Promise<T | null>, lang = 'en'): Promise<SerialDoc | undefined> {
  try {
    const saved = await read?.<SerialDoc>(perLanguage(SERIAL_DOCUMENT, lang))
    // 0.30.1: a book kept with "?" diamonds for its accents is asked again (it starts over, the same book)
    if (saved && Array.isArray(saved.pieces) && garbled(saved.pieces)) return undefined
    return saved && saved.version === 1 && Array.isArray(saved.pieces) && Array.isArray(saved.cuts) && saved.cuts.length ? saved : undefined
  } catch { return undefined }
}

export async function saveSerial(doc: SerialDoc, write?: (name: string, data: any) => Promise<void>): Promise<void> {
  await write?.(perLanguage(SERIAL_DOCUMENT, doc.lang ?? 'en'), doc)
}
