// GEM YT 1.0 (2026-11-24): the ＋ tag picker, shared by the Creators tiles and the Channel part. GEM Layer's menu: a
// check per tag (click: on / off), New tag… (the bar's name box). Live: the rows are read again as the tags change.
import type { Tag } from '../core/tags'
import { t } from '../words'   // NEW (0.31.0, GEM Layer's V3)

export type TagMenu = { close(): void; update?(): void }

export function openTagMenu(
  ui: any, at: HTMLElement, channel: { id: string; name: string }, tags: () => Tag[],
  on: { toggle(tagId: string): void; add(): void; closed?(): void },
): TagMenu | null {
  if (!ui?.openMenu) { on.add(); return null }
  const rows = () => {
    const list = tags()
    const has = new Set(list.filter(g => g.channels.includes(channel.id)).map(g => g.id))
    return [
      { type: 'header', label: t('Tags of {name}', { name: channel.name }) },
      ...list.map(g => ({ id: g.id, label: g.name, detail: `${g.channels.length}`, check: 'box', checked: has.has(g.id) })),
      ...(list.length ? [{ type: 'separator' }] : []),
      { id: '__new', label: t('New tag…'), icon: '＋' },
    ]
  }
  return ui.openMenu({
    at, items: rows, label: t('Tags'),
    onToggle: (row: { id: string }) => on.toggle(row.id),
    onPick: (row: { id: string }) => { if (row.id === '__new') on.add(); else on.toggle(row.id) },
    onClose: () => on.closed?.(),
  })
}
