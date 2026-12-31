// widgets/gem-video-club/words.ts
//
// NEW (0.26.0, 2026-12-30; GEM Layer's V3): GEM Video Club's words in GEM Layer's language (sdk.i18n(); its French in
// locales/fr.json), for every file of the widget: Widget.vue gives its SDK once (setClubWords), the other files
// import t / tn / num from here. English until then, and on an older GEM Layer (no sdk.i18n).
//   A text kept in English in a constant (a label list) is marked words('…') and translated where it's shown: never
//   a translated text in a constant (it wouldn't follow a language change).
//   Imported as './words.ts': the files its tests load run in plain Node, which needs the extension (no SDK there:
//   the words are English, as the tests expect).
import type { WidgetSdk, WidgetI18n } from 'gem/widgets'

type Vars = Record<string, unknown>
let i18n: WidgetI18n | null = null

/** Widget.vue's setup: this widget's SDK (its words). */
export function setClubWords(sdk: WidgetSdk | undefined): void {
  const w = sdk?.i18n?.()
  if (w) i18n = w
}

const fill = (text: string, vars?: Vars) => vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

export function t(text: string, vars?: Vars): string {
  return i18n ? i18n.t(text, vars) : fill(text, vars)
}

export function tn(one: string, other: string, count: number, vars?: Vars): string {
  return i18n ? i18n.tn(one, other, count, vars) : fill(count === 1 ? one : other, { count: count.toLocaleString(), ...vars })
}

/** An English text translated where it's shown (t(text) there). */
export const words = (text: string): string => text

/** French shown (units: o / Ko, b/s). */
export function isFrench(): boolean {
  return i18n?.lang() === 'fr'
}

/**
 * NEW (0.27.0, Guillaume: "TMDB requests should follow the language"): the language TMDB is asked in, as TMDB writes it.
 * French is asked as fr-FR, TMDB's best-filled French (its fr-CA has few translations). English (and pseudo): en-US.
 */
export function tmdbLanguage(): string {
  return i18n?.lang?.() === 'fr' ? 'fr-FR' : 'en-US'
}

/** A number as the language writes it, with <digits> decimals if given (1,5 / 1.5). */
export function num(n: number, digits?: number): string {
  const v = Number(n) || 0
  const opts = digits == null ? undefined : { minimumFractionDigits: digits, maximumFractionDigits: digits }
  return i18n ? i18n.formatNumber(v, opts) : digits == null ? v.toLocaleString() : v.toFixed(digits)
}

/** A percentage: « 45 % » (a no-break space in French), "45%". */
export function percent(n: number, digits?: number): string {
  return `${num(n, digits)}${isFrench() ? '\u00a0' : ''}%`
}

/** A date and time, and a time, as the language writes them. */
export function dateTime(d: Date | number): string {
  return i18n ? i18n.formatDateTime(d) : new Date(d).toLocaleString()
}
export function time(d: Date | number): string {
  return i18n ? i18n.formatTime(d) : new Date(d).toLocaleTimeString()
}

/**
 * A sentence around one of its blanks, for a word shown in bold in the middle: around(t('Recording {time} of
 * {limit}', { limit }), 'time') → ['Recording ', ' of 5:00'] (French puts it where its order wants).
 */
export function around(text: string, name: string): [string, string] {
  const i = text.indexOf(`{${name}}`)
  return i < 0 ? [text, ''] : [text.slice(0, i), text.slice(i + name.length + 2)]
}
