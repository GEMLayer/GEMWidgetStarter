// widgets/gem-files/words.ts
//
// NEW (0.28.0, 2026-12-29; GEM Layer's V3): GEM Files' words in GEM Layer's language (sdk.i18n(), README "Your widget
// in French"): its French in locales/fr.json. On an older GEM Layer (no i18n), the English, its {blanks} filled.
// The modules without an SDK (quickFilter.ts) get them from Widget.vue (setFilterWords).
import type { WidgetSdk } from 'gem/widgets'

type Vars = Record<string, unknown>
const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

export type FilesWords = {
  t(text: string, vars?: Vars): string
  tn(one: string, other: string, count: number, vars?: Vars): string
  /** "A, B or C" in the language shown. */
  orList(items: string[]): string
  /** A number as the language writes it (1 234). */
  num(n: number): string
  /** The locale for toLocale…String (undefined: the WebView's own). */
  locale(): string | undefined
}

/** English, as before (tests, an older GEM Layer). */
export const ENGLISH_WORDS: FilesWords = {
  t: fill,
  tn: (one, other, count, vars) => fill(count === 1 ? one : other, { count: count.toLocaleString(), ...vars }),
  orList: items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`,
  num: n => n.toLocaleString(),
  locale: () => undefined,
}

export function filesWords(sdk: WidgetSdk | undefined): FilesWords {
  const i18n = sdk?.i18n?.()
  if (!i18n) return ENGLISH_WORDS
  return {
    t: (text, vars) => i18n.t(text, vars),
    tn: (one, other, count, vars) => i18n.tn(one, other, count, vars),
    orList: items => i18n.formatList(items, 'disjunction'),
    num: n => i18n.formatNumber(n),
    locale: () => i18n.locale(),
  }
}
