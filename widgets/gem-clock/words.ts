// widgets/gem-clock/words.ts
//
// NEW (0.20.0, 2026-12-29; GEM Layer's V3): Clock's words in GEM Layer's language (sdk.i18n(), README "Your widget in
// French"): its French in locales/fr.json. On an older GEM Layer (no i18n), the English, its {blanks} filled.
import type { WidgetSdk } from 'gem/widgets'

type Vars = Record<string, unknown>
const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

export function clockWords(sdk: WidgetSdk | undefined) {
  const i18n = sdk?.i18n?.()
  return {
    t: (text: string, vars?: Vars) => i18n ? i18n.t(text, vars) : fill(text, vars),
    tn: (one: string, other: string, count: number, vars?: Vars) =>
      i18n ? i18n.tn(one, other, count, vars) : fill(count === 1 ? one : other, { count, ...vars }),
    tc: (context: string, text: string, vars?: Vars) => i18n ? i18n.tc(context, text, vars) : fill(text, vars),
    /** The locale for toLocale…String (undefined: the WebView's own). */
    locale: () => i18n?.locale(),
    lang: () => i18n?.lang() ?? 'en',
  }
}
export type ClockWords = ReturnType<typeof clockWords>
