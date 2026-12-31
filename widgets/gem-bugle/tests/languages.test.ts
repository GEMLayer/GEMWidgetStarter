// 0.30.0: the sources in GEM Layer's language (languages.ts): each source's language table, English where none.
import test from 'node:test'
import assert from 'node:assert/strict'
import { feedTwin, perLanguage, sourceLanguage } from '../languages.ts'
import { GDELT_DESK, gdeltQuery } from '../desks/gdelt.ts'
import { featuredEndpoint, parseWikipediaDay } from '../desks/wikipedia.ts'
import { garbled, looksLikeHeading, makeSerial, nextBook, serialBooks, splitParagraph, SERIAL_BOOKS } from '../serial.ts'
import { dailyCryptogram, plainLetters } from '../cryptogram.ts'
import { proverbsFor, PROVERBS } from '../proverbs.ts'
import { ordinal } from '../words.ts'

test('a language with no entry reads English; documents kept apart by language', () => {
  assert.equal(sourceLanguage('fr').wikipedia, 'fr')
  assert.equal(sourceLanguage('de').gdelt, 'english')
  assert.equal(perLanguage('edition-v1', 'en'), 'edition-v1')
  assert.equal(perLanguage('edition-v1', 'fr'), 'edition-v1-fr')
  assert.equal(featuredEndpoint('fr'), 'https://fr.wikipedia.org/api/rest_v1/feed/featured/')
  assert.match(gdeltQuery('french'), /query=sourcelang%3Afrench&/)
})

test('a feed read from its twin in another language, never in English', () => {
  const cbc = 'https://rss.cbc.ca/lineup/topstories.xml'
  assert.equal(feedTwin(cbc, 'en'), undefined)
  assert.equal(feedTwin(cbc, 'fr')?.feedUrl, 'https://ici.radio-canada.ca/rss/4159')
  assert.equal(feedTwin('https://feeds.npr.org/1001/rss.xml', 'fr'), undefined)
})

test('GDELT: each language asked on its own schedule, the wait after a 429 for all', async () => {
  const asked: string[] = []
  const ok = async (url: string) => { asked.push(url); return { ok: true, status: 200, text: async () => '{"articles":[]}' } }
  // an older Bugle's memory: English asked a minute ago
  const memory: Record<string, unknown> = { lastAt: 1_000_000, country: 'United States' }
  const ctx = { dateKey: '2026-12-06', region: { country: 'US' as const, locale: 'en-US' }, now: 1_060_000, memory, lang: 'en' }
  assert.ok((await GDELT_DESK.load(ok as any, ctx)).kept)
  await GDELT_DESK.load(ok as any, { ...ctx, lang: 'fr' })
  assert.equal(asked.length, 1)
  assert.match(asked[0], /sourcelang%3Afrench/)
  assert.ok((await GDELT_DESK.load(ok as any, { ...ctx, lang: 'fr', now: ctx.now + 60_000 })).kept)
  memory.waitUntil = ctx.now + 40 * 60_000
  assert.ok((await GDELT_DESK.load(ok as any, { ...ctx, now: ctx.now + 30 * 60_000 })).kept)
  assert.equal(asked.length, 1)
})

test('Wikipedia: another wiki’s pages outside the articles left out', () => {
  const page = (title: string, ns = 0) => ({ titles: { normalized: title }, namespace: { id: ns }, content_urls: { desktop: { page: `https://fr.wikipedia.org/wiki/${encodeURIComponent(title)}` } } })
  const day = parseWikipediaDay({ mostread: { articles: [page('Wikipédia:Accueil principal', 4), page('Spécial:Recherche', -1), page('Montréal')] } }, '2026-12-31', 0)
  assert.deepEqual(day.wiki.mostRead.map(a => a.title), ['Montréal'])
})

test('the serial: a French shelf in French, its own book order, French headings', () => {
  assert.equal(serialBooks('de'), SERIAL_BOOKS)
  const fr = serialBooks('fr')
  assert.ok(fr.length >= 8 && fr.every(b => Number.isInteger(b.id)))
  const pieces = Array.from({ length: 30 }, (_, i) => ({ k: 'p' as const, t: `Paragraphe ${i}.` }))
  const doc = makeSerial(0, pieces, '2026-12-31', 'html', 'fr')
  assert.equal(doc.title, fr[0].title)
  assert.equal(doc.lang, 'fr')
  assert.equal(nextBook(doc, 'fr'), 1)
  // an English book doesn't move the French shelf on (it starts over), nor the reverse
  assert.equal(nextBook({ ...doc, lang: undefined }, 'fr'), 0)
  assert.equal(nextBook(doc, 'en'), 0)
  assert.equal(makeSerial(0, pieces, 'd', 'text').lang, undefined)
  for (const h of ['CHAPITRE PREMIER', 'PREMIÈRE PARTIE', 'Livre II', 'LE PENSIONNAIRE', 'ÉTÉ']) assert.ok(looksLikeHeading(h), h)
  for (const p of ['Il arriva chez nous un dimanche.', 'LE MATIN DU DÉPART, très tôt']) assert.ok(!looksLikeHeading(p), p)
  // a sentence ending inside French quotation marks stays whole
  const long = Array.from({ length: 40 }, (_, i) => `Il dit : « Voici la phrase numéro ${i} du chapitre. » Puis il se tut longtemps.`).join(' ')
  assert.ok(splitParagraph(long).every(piece => !piece.t.startsWith('»')))
})

test('the cryptogram: French sayings in French, in the code’s 26 letters', () => {
  assert.equal(proverbsFor('de'), PROVERBS)
  assert.equal(plainLetters('À cœur vaillant, Ça'), 'A COEUR VAILLANT, CA')
  for (let d = 1; d <= 28; d++) {
    const c = dailyCryptogram(`2026-02-${String(d).padStart(2, '0')}`, 'fr')
    assert.ok(!/[À-ÿŒ]/i.test(c.plain), c.plain)
    assert.equal(c.cipher.replace(/[A-Z]/g, ch => c.key[ch]), c.plain)
  }
  // English unchanged by the language parameter
  assert.deepEqual(dailyCryptogram('2026-12-31'), dailyCryptogram('2026-12-31', 'en'))
})

test('ranks in English without an SDK', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd'])
})

test('a book read in the wrong encoding is never kept', () => {
  const pieces = Array.from({ length: 30 }, (_, i) => ({ k: 'p' as const, t: `L\uFFFDtrange voyage ${i}` }))
  assert.ok(garbled(pieces))
  assert.throws(() => makeSerial(0, pieces, '2026-12-31', 'html', 'fr'), /couldn’t be read/)
  assert.ok(!garbled([{ k: 'p', t: 'L’étrange voyage' }]))
})
