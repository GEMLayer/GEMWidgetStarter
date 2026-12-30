// widgets/gem-tree-view/words.ts
//
// NEW (0.8.0, 2026-12-30; GEM Layer's V3): Tree View's words in GEM Layer's language (sdk.i18n(); its French in
// locales/fr.json). English on an older GEM Layer (no sdk.i18n).
import type { WidgetSdk } from 'gem/widgets'

type Vars = Record<string, unknown>
const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

/** An English text translated where it's shown (t(text) there): tree.ts's row errors, which have no SDK. */
export const words = (text: string): string => text

export type TreeWords = {
  t(text: string, vars?: Vars): string
  tn(one: string, other: string, count: number, vars?: Vars): string
  /** 1,234 / 1 234. */
  num(n: number): string
  /** 1.2 GB / 1,2 Go. */
  size(bytes: number): string
}

function englishSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  let value = Math.max(0, bytes), unit = 0
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++ }
  return `${value >= 100 || unit === 0 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[unit]}`
}

export const ENGLISH_WORDS: TreeWords = {
  t: fill,
  tn: (one, other, count, vars) => fill(count === 1 ? one : other, { count: count.toLocaleString(), ...vars }),
  num: n => n.toLocaleString(),
  size: englishSize,
}

/** Tree View's words from its SDK (English on an older GEM Layer). */
export function treeWords(sdk: WidgetSdk | undefined): TreeWords {
  const i18n = sdk?.i18n?.()
  if (!i18n) return ENGLISH_WORDS
  return {
    t: (text, vars) => i18n.t(text, vars),
    tn: (one, other, count, vars) => i18n.tn(one, other, count, vars),
    num: n => i18n.formatNumber(n),
    size: bytes => i18n.formatSize(bytes),
  }
}
