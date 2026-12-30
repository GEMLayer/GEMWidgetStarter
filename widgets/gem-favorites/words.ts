// widgets/gem-favorites/words.ts
//
// NEW (0.9.0, 2026-12-30; GEM Layer's V3): Favorites' words in GEM Layer's language (sdk.i18n(); its French in
// locales/fr.json). English on an older GEM Layer (no sdk.i18n).
import type { WidgetSdk } from 'gem/widgets'

type Vars = Record<string, unknown>
const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

export type FavWords = {
  t(text: string, vars?: Vars): string
  tn(one: string, other: string, count: number, vars?: Vars): string
  /** "A and B", « A et B ». */
  list(items: string[]): string
}

export const ENGLISH_WORDS: FavWords = {
  t: fill,
  tn: (one, other, count, vars) => fill(count === 1 ? one : other, { count, ...vars }),
  list: items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`,
}

/** Favorites' words from its SDK (English on an older GEM Layer). */
export function favWords(sdk: WidgetSdk | undefined): FavWords {
  const i18n = sdk?.i18n?.()
  if (!i18n) return ENGLISH_WORDS
  return {
    t: (text, vars) => i18n.t(text, vars),
    tn: (one, other, count, vars) => i18n.tn(one, other, count, vars),
    list: items => i18n.formatList(items),
  }
}
