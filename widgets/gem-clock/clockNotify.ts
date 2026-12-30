// widgets/gem-clock/clockNotify.ts
//
// NEW (0.19.0, 2026-12-20; GEM Layer's A11 batch 3, claude/reminders-design.md): CLOCK'S REMINDERS AND TIMERS AS THE
// COMPUTER'S OWN NOTIFICATIONS (sdk.notify), set ahead with `at`: GEM Layer shows them at their time, running or closed
// (Guillaume: notification only, one path). A ticked Alarm rings until answered (sound 'alarm'), else the usual sound.
//
// Asked once, after a click (saving a reminder, starting a timer: never out of nowhere at start). Until it's allowed,
// or once it was declined, Clock rings itself as before (in-app, while GEM Layer is open; the close warning stays).
// Declined: Clock's menu offers it again ("Ring while GEM Layer is closed…").
//
// What was handed to GEM Layer is kept (the document "clock-notify": the mode and each notification's signature), so a
// start of Clock sends only what changed. A notification is cancelled only after a user's change (prune): a calendar
// not loaded yet, or a provider offline, never takes reminders away. One whose time passed is left alone (shown, or
// about to be: its answer still reaches Clock).
import { ref } from 'vue'
import type { WidgetSdk } from 'gem/widgets'
import type { ClockTimer } from './runtime'
import { clockWords, type ClockWords } from './words'

const DOC = 'clock-notify'
const WINDOW_MS = 30 * 24 * 3600_000   // the next 30 days (each start of Clock sends what comes into it)
const ID = /^[A-Za-z0-9_.:-]{1,64}$/

export type ClockNotifyMode = 'unknown' | 'on' | 'off'
type NotifyDoc = { version: 1; mode: ClockNotifyMode; sent: Record<string, string> }
type SyncOpts = { ask?: boolean; prune?: boolean }

function fnv(text: string, seed: number) {
  let h = seed >>> 0
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(16).padStart(8, '0')
}

/** The notification's id: "cal-…" for a calendar reminder, "tmr-…" for a timer (onAction tells them apart by it). */
export function clockNotifyId(t: ClockTimer): string {
  const prefix = t.source === 'calendar' ? 'cal-' : 'tmr-'
  const raw = prefix + (t.source === 'calendar' ? (t.sourceId ?? t.id) : t.id)
  return ID.test(raw) ? raw : `${prefix}h${fnv(raw, 0x811c9dc5)}${fnv(raw, 0x01000193)}`
}

const signature = (t: ClockTimer) => `${t.endAt}|${t.audible ? 1 : 0}|${t.startsAt ?? ''}|${t.label}`

// CHANGED (0.20.0): in GEM Layer's language as it was when the notification was set (w: Clock's words)
function timeText(w: ClockWords, at: number) { return new Date(at).toLocaleTimeString(w.locale(), { hour: 'numeric', minute: '2-digit' }) }

function bodyOf(w: ClockWords, t: ClockTimer): string {
  if (t.source === 'calendar') {
    if (!t.startsAt) return w.t('Reminder')
    if (t.startsAt <= t.endAt) return w.t('Starts now ({time})', { time: timeText(w, t.startsAt) })
    const sameDay = new Date(t.startsAt).toDateString() === new Date(t.endAt).toDateString()
    return sameDay ? w.t('Starts at {time}', { time: timeText(w, t.startsAt) })
      : w.t('{date} at {time}', { date: new Date(t.startsAt).toLocaleDateString(w.locale(), { weekday: 'short', month: 'short', day: 'numeric' }), time: timeText(w, t.startsAt) })
  }
  if (t.snoozed) return w.t('Time’s up (snoozed).')
  const minutes = Math.max(1, Math.round(t.durationMs / 60_000))
  return minutes >= 60 && minutes % 60 === 0
    ? w.tn('Your 1-hour timer is done.', 'Your {count}-hour timer is done.', minutes / 60)
    : w.tn('Your 1-minute timer is done.', 'Your {count}-minute timer is done.', minutes)
}

export function createClockNotify(sdk: WidgetSdk) {
  const api = sdk.notify?.()
  const words = clockWords(sdk)
  const mode = ref<ClockNotifyMode>('unknown')
  let sent: Record<string, string> = {}
  let loaded = false
  const ready = (async () => {
    try {
      const doc = await sdk.configRead?.(DOC) as Partial<NotifyDoc> | null | undefined
      if (doc?.mode === 'on' || doc?.mode === 'off') mode.value = doc.mode
      if (doc?.sent && typeof doc.sent === 'object')
        for (const [k, v] of Object.entries(doc.sent)) if (ID.test(k) && typeof v === 'string') sent[k] = v
    } catch { /* first run */ }
    loaded = true
  })()
  function save() { void Promise.resolve(sdk.configWrite?.(DOC, { version: 1, mode: mode.value, sent } satisfies NotifyDoc)).catch(() => { }) }

  /** Whether GEM Layer has this one, as it is now (then GEM Layer rings it, not Clock). */
  function covers(t: ClockTimer) { return mode.value === 'on' && sent[clockNotifyId(t)] === signature(t) }

  let pending: { list: ClockTimer[]; ask: boolean; prune: boolean } | null = null
  let busy = false

  /** Hands GEM Layer the running ones of the next 30 days (the list as it is now; only what changed is sent). */
  function sync(list: ClockTimer[], opts: SyncOpts = {}) {
    if (!api) return
    pending = { list: [...list], ask: !!pending?.ask || !!opts.ask, prune: !!pending?.prune || !!opts.prune }
    if (!busy) void drain()
  }
  async function drain() {
    busy = true
    try {
      await ready
      while (pending) { const p = pending; pending = null; await run(p) }
    } catch (err) { console.warn('[clock] notifications', err) }
    finally { busy = false }
  }
  async function run({ list, ask, prune }: { list: ClockTimer[]; ask: boolean; prune: boolean }) {
    if (!api || mode.value === 'off' || (mode.value === 'unknown' && !ask)) return
    const now = Date.now()
    const wanted = new Map<string, ClockTimer>()
    for (const t of list)
      if (t.status === 'running' && t.endAt > now + 1000 && t.endAt <= now + WINDOW_MS) wanted.set(clockNotifyId(t), t)
    // Running ones whose time just came: Clock marks them done (covers) before they're forgotten here
    const listed = new Set(list.filter(t => t.status === 'running').map(clockNotifyId))
    let changed = false
    for (const [id, t] of wanted) {
      const sig = signature(t)
      if (sent[id] === sig) continue
      const r = await api.show({
        id, title: t.label || (t.source === 'calendar' ? words.t('Appointment') : words.t('Timer')), body: bodyOf(words, t),
        at: t.endAt, late: 'show', snooze: true, sound: t.audible ? 'alarm' : 'default',
      })
      if (r.ok) {
        sent[id] = sig; changed = true
        if (mode.value !== 'on') mode.value = 'on'
      } else if (r.reason === 'declined') {
        mode.value = 'off'; save(); return
      } else console.warn(`[clock] notification for “${t.label}” not set: ${r.error}`)
    }
    for (const id of Object.keys(sent)) {
      if (wanted.has(id)) continue
      const at = Number(sent[id].split('|')[0])
      // Its time passed: shown (or about to be), its answer still comes: only forgotten here
      if (!Number.isFinite(at) || at <= now) { if (!listed.has(id)) { delete sent[id]; changed = true } continue }
      if (!prune) continue
      const r = await api.cancel(id)
      if (r.ok) { delete sent[id]; changed = true }
    }
    if (changed) save()
  }

  /** Clock's menu, after a decline: asks again (a click). */
  function allow(list: ClockTimer[]) {
    if (mode.value === 'off') mode.value = 'unknown'
    sync(list, { ask: true })
  }

  return { mode, covers, sync, allow, available: !!api, loaded: () => loaded }
}
export type ClockNotify = ReturnType<typeof createClockNotify>
