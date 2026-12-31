// widgets/gem-corkboard/words.ts
//
// NEW (0.9.0, 2026-12-30; GEM Layer's V3): GEM Corkboard's words in GEM Layer's language (sdk.i18n(); its French in
// locales/fr.json), for every file of the widget: Widget.vue gives its SDK once (setCorkWords), the other files
// import t / tn / date from here. English until then, and on an older GEM Layer (no sdk.i18n).
//   A text kept in English in a constant (a label list) is marked words('…') and translated where it's shown: never
//   a translated text in a constant (it wouldn't follow a language change).
//   A file that has its own t (a title, a tile) imports t as tr.
import type { WidgetSdk, WidgetI18n } from 'gem/widgets'

type Vars = Record<string, unknown>
let i18n: WidgetI18n | null = null

/** Widget.vue's setup: this widget's SDK (its words). */
export function setCorkWords(sdk: WidgetSdk | undefined): void {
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

/** A number as the language writes it. */
export function num(n: number): string {
    const v = Number(n) || 0
    return i18n ? i18n.formatNumber(v) : v.toLocaleString('en-US')
}

/** A percentage: « 45 % » (a no-break space in French), "45%". */
export function percent(n: number): string {
    return `${num(n)}${i18n?.lang() === 'fr' ? '\u00a0' : ''}%`
}

/** A date as the language writes it: date(d, { month: 'short', day: 'numeric' }) → "Nov 12", « 12 nov. ». */
export function date(d: Date | number, opts: Intl.DateTimeFormatOptions): string {
    return i18n ? i18n.formatDate(d, opts) : new Date(d).toLocaleDateString('en-US', opts)
}

/** A size as the language writes it: "256 MB", « 256 Mo ». */
export function size(bytes: number): string {
    return i18n ? i18n.formatSize(bytes) : `${Math.round(bytes / 1048576)} MB`
}

/** A time as the language writes it. */
export function time(d: Date | number): string {
    return i18n ? i18n.formatTime(d) : new Date(d).toLocaleTimeString('en-US')
}

/**
 * A sentence around one of its blanks, for a word shown in bold in the middle: around(t('Moved {name} to…'), 'name')
 * → ['Moved ', ' to…'] (French puts it where its order wants).
 */
export function around(text: string, name: string): [string, string] {
    const i = text.indexOf(`{${name}}`)
    return i < 0 ? [text, ''] : [text.slice(0, i), text.slice(i + name.length + 2)]
}
