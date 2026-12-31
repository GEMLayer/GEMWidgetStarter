// widgets/gem-bugle/languages.ts
//
// NEW (0.30.0, 2026-12-31; Guillaume: "if a site offers a language switch we use it", as generic as the sources allow):
// what the Bugle reads in each language GEM Layer shows. The sources stay the reader's; where a source has the same
// thing in another language, the Bugle asks for that one. A language with no entry, or a source with no word for it,
// reads English.
//
// To add a language (GEM Layer shows it first: sdk.i18n().lang()):
//   1. an entry in SOURCE_LANGUAGES below (Wikipedia's wiki, GDELT's language name, Open-Meteo's place names);
//   2. optionally, its twins of the shelf's feeds (FEED_TWINS: the English feed's address → the same publisher's feed
//      in that language);
//   3. optionally, a shelf of public-domain books for the serial (serial.ts, SERIAL_SHELVES: Project Gutenberg numbers,
//      checked on gutenberg.org) and sayings for the cryptogram (proverbs.ts, PROVERBS_BY_LANGUAGE).
// What was fetched in each language is kept apart (edition-v1-<lang>, serial-v1-<lang>), so switching back shows the
// last edition at once.
//
// Realistic limits (English only, no switch offered): Hacker News, xkcd, the Open Trivia Database, Lichess's game
// data, the word games' lists (SCOWL), and the shelf's US feeds (NPR, PBS, the Guardian, the New York Times, Ars
// Technica, NASA, the good-news sites). NHL team names stay the API's default (its French names, where it has them,
// are the same words, and the reader's teams are matched by name).

export type SourceLanguage = {
  /** Wikipedia's wiki: <wikipedia>.wikipedia.org (its daily feed exists for the larger wikis) */
  wikipedia: string
  /** GDELT's name of the language (its query's sourcelang:) */
  gdelt: string
  /** Open-Meteo's geocoding language (the weather ear's place names) */
  geocoding: string
}

export const SOURCE_LANGUAGES: Readonly<Record<string, SourceLanguage>> = {
  en: { wikipedia: 'en', gdelt: 'english', geocoding: 'en' },
  fr: { wikipedia: 'fr', gdelt: 'french', geocoding: 'fr' },
}

/** The source's words for <lang>, English where it has none. */
export function sourceLanguage(lang: string): SourceLanguage {
  return SOURCE_LANGUAGES[lang] ?? SOURCE_LANGUAGES.en
}

export type FeedTwin = { feedUrl: string; siteUrl: string; title: string }

/**
 * The same publisher's feed in another language, by the English feed's address (however the reader added it). Only
 * official feeds, like the shelf's. The subscription isn't changed: its stories come from the twin while GEM Layer
 * shows that language.
 */
export const FEED_TWINS: Readonly<Record<string, Readonly<Record<string, FeedTwin>>>> = {
  fr: {
    // CBC's top stories → Radio-Canada's news (ICI Radio-Canada Info, CBC/Radio-Canada's French service)
    'https://rss.cbc.ca/lineup/topstories.xml': { feedUrl: 'https://ici.radio-canada.ca/rss/4159', siteUrl: 'https://ici.radio-canada.ca/info', title: 'Radio-Canada Info' },
  },
}

/** The feed to read for <feedUrl> in <lang>: its twin, or none (the feed itself). */
export function feedTwin(feedUrl: string, lang: string): FeedTwin | undefined {
  return lang === 'en' ? undefined : FEED_TWINS[lang]?.[feedUrl]
}

/** A document kept per language: English keeps its old name (edition-v1), the others add theirs (edition-v1-fr). */
export function perLanguage(name: string, lang: string): string {
  return lang === 'en' ? name : `${name}-${lang}`
}
