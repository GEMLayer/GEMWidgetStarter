// widgets/gem-weather/words.ts
//
// NEW (2.4.0, 2026-12-30; GEM Layer's V3): GEM Weather's words in GEM Layer's language (sdk.i18n(); its French in
// locales/fr.json). An older GEM Layer: the English, its {blanks} filled. weather.ts and moon.ts have no SDK: their
// texts are marked with words() and translated where they're shown; their errors are WordsErrors (the English
// sentence and its blanks), translated by message().
import type { WidgetSdk } from 'gem/widgets'

export type Vars = Record<string, unknown>
const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

/** A text for the words tool, translated where it's shown. */
export const words = (english: string) => english

/** An error whose sentence is translated where it's shown (its message: the English, filled). */
export class WordsError extends Error {
  readonly words: string
  readonly vars?: Vars
  constructor(words: string, vars?: Vars) { super(fill(words, vars)); this.words = words; this.vars = vars }
}

export type WeatherWords = {
  t(text: string, vars?: Vars): string
  tn(one: string, other: string, count: number, vars?: Vars): string
  /** The locale for Intl (fr-CA, en-US…). */
  locale(): string
  /** The language for Open-Meteo's place names ('en', 'fr'). */
  lang(): string
  /** An error as the user reads it. */
  message(e: unknown, fallback: string): string
}

export function weatherWords(sdk: WidgetSdk | undefined): WeatherWords {
  const i18n = sdk?.i18n?.()
  const t = (text: string, vars?: Vars) => i18n ? i18n.t(text, vars) : fill(text, vars)
  return {
    t,
    tn: (one, other, count, vars) => i18n ? i18n.tn(one, other, count, vars) : fill(count === 1 ? one : other, { count, ...vars }),
    locale: () => i18n?.locale() ?? (navigator.language || 'en'),
    lang: () => { const l = i18n?.lang(); return l && l !== 'pseudo' ? l : (navigator.language || 'en').split('-')[0] },
    message: (e, fallback) => e instanceof WordsError ? t(e.words, e.vars) : e instanceof Error ? e.message : t(fallback),
  }
}
