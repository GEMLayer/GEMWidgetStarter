// widgets/gem-yt/words.ts
//
// NEW (0.31.0, 2026-12-31; GEM Layer's V3): GEM YT's words in GEM Layer's language (sdk.i18n(); its French in
// locales/fr.json), for every file of the widget: Widget.vue gives its SDK once (setYtWords), the other files import
// t / tn / num from here. English until then, and on an older GEM Layer (no sdk.i18n). GEM Layer's language is a Vue
// ref read by t / tn, so a template or a computed that calls them redraws when it changes.
//   A text kept in English in a constant (a label list) is marked words('…') and translated where it's shown: never
//   a translated text in a constant (it wouldn't follow a language change).
//   What YouTube writes stays in its language: the titles, the channels' names, YouTube's own "3 days ago" when a
//   date couldn't be read, the comments.
import type { WidgetSdk, WidgetI18n } from 'gem/widgets'

type Vars = Record<string, unknown>
let i18n: WidgetI18n | null = null

/** Widget.vue's setup: this widget's SDK (its words). */
export function setYtWords(sdk: WidgetSdk | undefined): void {
  const w = sdk?.i18n?.()
  if (w) i18n = w
}

const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

export function t(text: string, vars?: Vars): string {
  return i18n ? i18n.t(text, vars) : fill(text, vars)
}

/** A plural; a `count` in vars is shown instead of the number (a compact one: « 1,2 k abonnés »). */
export function tn(one: string, other: string, count: number, vars?: Vars): string {
  return i18n ? i18n.tn(one, other, count, vars) : fill(count === 1 ? one : other, { count: count.toLocaleString(), ...vars })
}

/** An English text translated where it's shown (t(text) there). */
export const words = (text: string): string => text

/** French shown. */
export function isFrench(): boolean {
  return i18n?.lang() === 'fr'
}

/** A number as the language writes it, with <digits> decimals if given (1,5 / 1.5). */
export function num(n: number, digits?: number): string {
  const v = Number(n) || 0
  const opts = digits == null ? undefined : { minimumFractionDigits: digits, maximumFractionDigits: digits }
  return i18n ? i18n.formatNumber(v, opts) : digits == null ? v.toLocaleString() : v.toFixed(digits)
}

/** "1.2K", "3.4M", "2B"; in French « 1,2 k », « 3,4 M », « 2 G » (Intl's compact notation, one decimal at most). */
export function compactNum(n: number): string {
  const v = Number(n) || 0
  if (i18n) return i18n.formatNumber(v, { notation: 'compact', maximumFractionDigits: 1 })
  if (v >= 1e9) return `${+(v / 1e9).toFixed(1)}B`
  if (v >= 1e6) return `${+(v / 1e6).toFixed(1)}M`
  if (v >= 1e3) return `${+(v / 1e3).toFixed(1)}K`
  return String(v)
}

/** "12K subscribers" / « 12 k abonnés ». */
export function subscribers(n: number): string {
  return tn('{count} subscriber', '{count} subscribers', n, { count: compactNum(n) })
}

/** A percentage: « 45 % » (a no-break space in French), "45%". */
export function percent(n: number, digits?: number): string {
  return `${num(n, digits)}${isFrench() ? '\u00a0' : ''}%`
}

/** A date, a date and time, a time, as the language writes them. */
export function date(d: Date | number, opts?: Intl.DateTimeFormatOptions): string {
  return i18n ? i18n.formatDate(d, opts) : new Date(d).toLocaleDateString(undefined, opts)
}
export function dateTime(d: Date | number): string {
  return i18n ? i18n.formatDateTime(d) : new Date(d).toLocaleString()
}
export function time(d: Date | number, opts?: Intl.DateTimeFormatOptions): string {
  return i18n ? i18n.formatTime(d, opts) : new Date(d).toLocaleTimeString(undefined, opts)
}

/**
 * A sentence around one of its blanks, for a word shown in bold in the middle: around(t('Tags of {name}', { … }),
 * 'name') → ['Tags of ', ''] (French puts it where its order wants).
 */
export function around(text: string, name: string): [string, string] {
  const i = text.indexOf(`{${name}}`)
  return i < 0 ? [text, ''] : [text.slice(0, i), text.slice(i + name.length + 2)]
}
