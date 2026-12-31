// shared/library-ui/words.ts
//
// NEW (4.7.0, 2026-12-30; GEM Layer's V3): the library's words, in the language of the widget showing it. A shared
// component has no words of its own: it reads its widget's (its SDK's i18n(): the widget's words, then GEM Layer's,
// then English), so each widget that uses the library carries their French in its own locales/fr.json (the words tool
// lists them with the widget's: tools/i18n.mjs reads the shared libraries a widget imports).
//   A component's setup: const { t, tn } = useLibraryWords()
import { inject } from 'vue'
import type { WidgetSdk } from 'gem/widgets'

type Vars = Record<string, unknown>
const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

export function useLibraryWords() {
  const i18n = inject<WidgetSdk | undefined>('widgetSdk', undefined)?.i18n?.()
  return {
    t: (text: string, vars?: Vars): string => i18n ? i18n.t(text, vars) : fill(text, vars),
    tn: (one: string, other: string, count: number, vars?: Vars): string =>
      i18n ? i18n.tn(one, other, count, vars) : fill(count === 1 ? one : other, { count, ...vars }),
  }
}

/** An English text translated where it's shown (t(text) there). */
export const words = (text: string): string => text
