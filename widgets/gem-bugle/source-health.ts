import { t as tr, tn } from './words.ts'   // NEW (0.29.0, GEM Layer's V3; .ts: its tests run in plain Node)
import type { BugleSource } from './model'

export type SourceHealth = {
  tone: 'unknown' | 'healthy' | 'error' | 'paused'
  label: string
  detail: string
}

function relativeTime(time: number | undefined, now: number): string {
  if (!time) return 'never'
  const minutes = Math.max(0, Math.round((now - time) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return tr('{count}m ago', { count: minutes })   // 0.29.0: the English as before (« il y a 5 min »)
  const hours = Math.round(minutes / 60)
  if (hours < 24) return tr('{count}h ago', { count: hours })
  return tr('{count}d ago', { count: Math.round(hours / 24) })
}

export function sourceHealth(source: BugleSource, now = Date.now()): SourceHealth {
  if (!source.enabled) {
    return { tone: 'paused', label: tr('Paused'), detail: tr('Not included in refreshes') }
  }
  if (source.lastError) {
    return {
      tone: 'error',
      label: tr('Needs attention'),
      detail: tr('{error} · checked {when}', { error: source.lastError, when: relativeTime(source.lastCheckedAt, now) }),
    }
  }
  if (source.lastCheckedAt) {
    const count = source.lastItemCount ?? 0
    return {
      tone: 'healthy',
      label: tr('Healthy'),
      detail: tr('{items} · checked {when}', { items: tn('{count} item', '{count} items', count), when: relativeTime(source.lastCheckedAt, now) }),
    }
  }
  return { tone: 'unknown', label: tr('Not checked'), detail: tr('Check sources to test this feed') }
}
