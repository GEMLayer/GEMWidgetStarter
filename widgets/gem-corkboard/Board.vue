<!-- widgets/corkboard/Board.vue -->
<!--
    THE BOARD (0.1.0): the stacks and pinned groups of a view (a board, or a group opened), a page at a time.
      Drag a stack: the others make room as on a hub (GEM Layer's useGridArrange). Over the MIDDLE of
      another stack it piles onto it (on a group's pin: into the group); Shift swaps; Alt places it freely.
      Drag a stack's corner: it grows or shrinks (1 × 1 to a page, 0.2.5), pushing the others. Hold it at an edge or over a page dot
      to change page (the empty dot is a new page).
      Double-click the cork: a note there. Right-click: GEM Layer's menu (menus.ts). Wheel / PageUp / PageDown: pages.
-->
<template>
    <div ref="boardEl" class="cb-board" :class="{ arranging }" tabindex="0" :aria-label="tr('Board')"
         @dblclick="onDbl" @contextmenu="onCtx" @wheel.passive="onWheel" @keydown="onKey" @dragover="onDragOver" @drop="onDrop">
        <div v-if="group" class="cb-crumbs" data-gem-skin="crumbs">
            <button class="cb-crumb" type="button" data-drop="root" :class="{ 'drop-target': grid.target.value?.mode === 'crumb' }"
                    v-gem-tooltip="tr('Back to the board. Drop a stack here to take it out of the group.')" @click="desk.leaveGroup()">‹ {{ boardTitle }}</button>
            <span class="cb-head" data-gem-skin="pin" :class="'p-' + group.pin"></span>
            <span class="cb-gtitle" data-gem-skin="hand">{{ group.name }}</span>
            <span v-if="groupDue" class="cb-due" :class="'s-' + groupDue.state" v-gem-tooltip="tr('Due {date}', { date: groupDue.long })">{{ groupDue.short }}</span>
        </div>

        <div v-for="c in cards" :key="c.it.id" class="cb-item" data-gem-skin="card" :data-gem-state="cardState(c)" :data-id="c.it.id" :data-kind="c.it.kind"
             v-bind="grid.item(c.it.id)" :class="cardClass(c)" :style="cardStyle(c)" tabindex="0" role="button" :aria-label="ariaOf(c.it)"
             v-gem-tooltip="c.look !== 'full' ? desk.labelOf(c.it) : ''"
             @pointerdown="down($event, c.it)" @click="openItem(c.it)" @keydown.enter.prevent="openItem(c.it)" @keydown.space.prevent="openItem(c.it)">
            <template v-if="c.it.kind === 'stack'">
                <div class="cb-paper" data-gem-skin="note" :data-gem-value="c.it.notes.length">
                    <template v-if="c.look === 'tiny'"><span class="cb-ini" data-gem-skin="hand">{{ initials(c.it.name) }}</span></template>
                    <div v-else-if="c.look === 'title'" class="cb-ttl" data-gem-skin="hand">{{ c.it.name }}</div>
                    <template v-else>
                        <div class="cb-tape" data-gem-skin="tape">{{ c.it.name }}</div>
                        <div class="cb-ptitle"><span v-if="c.it.numbered && top(c.it).num" class="cb-pnum">#{{ top(c.it).num }}</span> {{ noteLabel(top(c.it)) || tr('Empty note') }}</div>
                        <div class="cb-pprev">
                            <div v-for="(l, i) in previewLines(c.it, c.h)" :key="i" :class="{ d: l.done }">{{ l.text }}</div>
                        </div>
                        <div class="cb-pfoot"><span>{{ c.it.notes.length }} note{{ c.it.notes.length === 1 ? '' : 's' }}</span><span v-if="prog(c.it)">{{ prog(c.it) }}</span></div>
                    </template>
                </div>
                <span v-if="c.look === 'tiny'" class="cb-badge">{{ c.it.notes.length }}</span>
                <div v-if="c.it.flags.length" class="cb-flags">
                    <span v-for="f in c.it.flags" :key="f" class="cb-flag" :style="{ '--fc': `var(--cb-fl-${f})` }" v-gem-tooltip="tr(FLAG_NAMES[f])"></span>
                </div>
                <span v-if="dueOf(c.it)" class="cb-spin"><span class="cb-head p-red" data-gem-skin="pin"></span><span class="cb-due" :class="'s-' + dueOf(c.it)!.state">{{ dueOf(c.it)!.short }}</span></span>
                <span v-if="'rect' in c.it.place" class="cb-resize" v-gem-tooltip="tr('Drag to make it bigger or smaller')"
                      @pointerdown.stop="resizeDown($event, c.it)" @click.stop></span>
            </template>
            <template v-else-if="c.it.kind === 'photo'">
                <div class="cb-print" data-gem-skin="print" :style="printStyle(c, c.it)">
                    <div class="cb-pimg"><img :src="c.it.url" alt="" draggable="false" /><svg v-ink="c.it.ink" :viewBox="`0 0 1000 ${Math.round(1000 * c.it.h / Math.max(1, c.it.w))}`" preserveAspectRatio="none" aria-hidden="true"></svg></div>
                    <div v-if="c.look === 'full' && c.it.caption" class="cb-pcap" data-gem-skin="hand">{{ c.it.caption }}</div>
                    <span class="cb-head cb-ppin p-red" data-gem-skin="pin"></span>
                    <span v-if="'rect' in c.it.place" class="cb-resize" v-gem-tooltip="tr('Drag to make it bigger or smaller (it keeps its shape)')"
                          @pointerdown.stop="resizeDown($event, c.it)" @click.stop></span>
                </div>
            </template>
            <template v-else>
                <div class="cb-gpapers">
                    <span v-for="(col, i) in groupColors(c.it)" :key="i" class="cb-gp" data-gem-skin="group-paper" :class="'c-' + col" :style="{ '--r': [-7, 6, -2][i] + 'deg', '--dx': [-8, 8, 0][i] + 'px', '--dy': [5, 2, -2][i] + 'px' }"></span>
                </div>
                <div v-if="c.look !== 'tiny'" class="cb-gcard" data-gem-skin="group-card"><div class="cb-gname" data-gem-skin="hand">{{ c.it.name }}</div><div class="cb-gmeta">{{ tn('{count} stack', '{count} stacks', members(c.it)) }}</div></div>
                <span class="cb-gpin" :class="'p-' + c.it.pin"><span class="cb-head" data-gem-skin="pin"></span><span v-if="dueOf(c.it) && c.look !== 'tiny'" class="cb-due" :class="'s-' + dueOf(c.it)!.state">{{ dueOf(c.it)!.short }}</span></span>
                <span v-if="c.look === 'tiny'" class="cb-badge">{{ members(c.it) }}</span>
            </template>
            <!-- 0.8.0: about to go to another page, when the bar is full -->
            <span v-if="grid.leaving.value?.ids.has(c.it.id)" class="cb-leaving" :style="{ '--leave-ms': grid.leaving.value.ms + 'ms' }" aria-hidden="true"></span>
        </div>

        <div v-if="!items.length" class="cb-empty" data-gem-skin="hand">{{ group ? tr('Drop stacks on the pin, or double-click to add one here') : tr('Double-click anywhere to start a note') }}</div>

        <div v-if="pageCount > 1 || dragged || grid.leaving.value" class="cb-pager" data-gem-skin="pager" role="group" :aria-label="tr('Pages')">
            <button class="cb-parr" type="button" :aria-label="tr('Previous page')" :disabled="page <= 0" @click="flip(-1)">‹</button>
            <template v-if="dots <= 8">
                <button v-for="i in dots" :key="i" class="cb-pdot" type="button" :data-page="i - 1"
                        :class="{ on: i - 1 === page, new: i - 1 === pageCount, 'drop-target': dotLit(i - 1) }"
                        :aria-label="i - 1 === pageCount ? tr('A new page') : tr('Page {n}', { n: i })" @click="goPage(i - 1)"></button>
            </template>
            <span v-else class="cb-pnum-txt">{{ page + 1 }} / {{ pageCount }}</span>
            <button class="cb-parr" type="button" :aria-label="tr('Next page')" :disabled="page >= pageCount - 1" @click="flip(1)">›</button>
        </div>
        <div class="cb-edge l" :class="{ on: edge < 0 }" :style="{ '--edge-ms': EDGE_MS + 'ms' }"></div>
        <div class="cb-edge r" :class="{ on: edge > 0 }" :style="{ '--edge-ms': EDGE_MS + 'ms' }"></div>
        <div v-if="hint" class="cb-deskhint" :class="{ drag: !!dragged }" v-html="hint"></div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, inject, watch, onMounted, onBeforeUnmount } from 'vue'
import { SHARED } from './shared'
import { measure, placeNew, cellAt } from './layout'
import { FLAG_NAMES, dueInfo, initials, noteLabel, progress, isText, textOf, rndTilt, clamp, CB_LOOK, DEF_SPAN, type Item, type Stack, type Group, type Note, type Photo } from './model'
import { drawInk, observeSize, useGridArrange } from 'gem/widgets'
import { t as tr, tn } from './words'   // NEW (0.9.2, GEM Layer's V3); tr: t is a local here
import type { Directive } from 'vue'

/** The ink drawn on a pinned picture (its print shows it). */
const vInk: Directive<SVGSVGElement, Photo['ink']> = { mounted: (el, b) => drawInk(el, b.value, CB_LOOK), updated: (el, b) => drawInk(el, b.value, CB_LOOK) }

const sh = inject(SHARED)!
const desk = sh.desk
const boardEl = ref<HTMLElement | null>(null)

const group = computed(() => desk.openGroupObj.value)
const groupDue = computed(() => dueInfo(group.value?.due))
const boardTitle = computed(() => desk.board.value?.title || tr('Untitled board'))

// ── Layout ──────────────────────────────────────────────────────────────────
const geoKey = ref(0)
const L = computed(() => { void desk.tick.value; void geoKey.value; return desk.layoutNow() })
const items = computed(() => { void desk.tick.value; return desk.viewItems() })
const pageCount = computed(() => L.value.pages)
/** A stack or a group is being dragged (set below: the grid's own state needs the page). */
const moving = ref(false)
const page = computed(() => { void desk.tick.value; return clamp(desk.page(), 0, pageCount.value - 1 + (moving.value ? 1 : 0)) })
const dots = computed(() => pageCount.value + (moving.value || (grid.leaving.value?.to ?? 0) >= pageCount.value ? 1 : 0))
const dotLit = (i: number) => { const t = grid.target.value; return (t?.mode === 'dot' && t.page === i) || grid.leaving.value?.to === i }

/**
 * What a card shows, by its own size (0.2.5, the finer grid: a stack can be as small as one cell):
 * tiny: initials and a badge; title: the stack's name, as much as fits (the whole of it in the tooltip); full.
 */
type Look = 'tiny' | 'title' | 'full'
/** The room around a card in its cells (0.2.5: the gap between two cards stays what it was). */
const cardPad = (g: { cell: number }) => clamp(g.cell * 0.14, 3, 14)
const lookOf = (w: number, h: number): Look => Math.min(w, h) < 52 ? 'tiny' : w < 118 || h < 104 ? 'title' : 'full'
type Card = { it: Item; x: number; y: number; w: number; h: number; span: number; look: Look }
const cards = computed<Card[]>(() => {
    void desk.tick.value
    const g = desk.geo.value, pad = cardPad(g), p = page.value
    const out: (Omit<Card, 'look'>)[] = []
    for (const it of items.value) {
        let x: number, y: number, w: number, h: number, span = 1
        const r = grid.rect(it.id)
        if (r) {
            if (Math.floor(r.row / g.rows) !== p && dragged.value !== it.id) continue
            x = g.ox + r.col * g.cell; y = g.oy + (r.row - p * g.rows) * g.cell; w = r.colSpan * g.cell; h = r.rowSpan * g.cell; span = r.colSpan * r.rowSpan
        } else {
            const f = L.value.free.get(it.id)
            if (!f || f.page !== p) continue
            x = g.ox + f.x * g.cell; y = g.oy + f.y * g.cell; w = f.w * g.cell; h = f.h * g.cell
        }
        out.push({ it, x: x + pad, y: y + pad, w: w - 2 * pad, h: h - 2 * pad, span })
    }
    return out.map(c => ({ ...c, look: lookOf(c.w, c.h) }))
})

function cardClass(c: Card) {
    const s = c.it.kind === 'stack' ? c.it as Stack : null
    const t = grid.target.value, at = t && 'id' in t && t.id === c.it.id ? t.mode : null
    return {
        stack: !!s, grp: c.it.kind === 'group', photo: c.it.kind === 'photo', ['c-' + (s?.color ?? 'chalk')]: !!s,
        many: !!s && s.notes.length > 1, lots: !!s && s.notes.length > 2, icon: c.look === 'tiny', titled: c.look === 'title',
        dragging: dragged.value === c.it.id,
        'drop-target': at === 'pile',
        'swap-target': at === 'swap',
        freeing: dragged.value === c.it.id && t?.mode === 'free',
        sized: c.w > 220 && c.h > 190,
    }
}
function cardStyle(c: Card) {
    const fs = clamp(Math.min(c.w, c.h) * 0.078, 10, 13.5)
    return { left: c.x + 'px', top: c.y + 'px', width: c.w + 'px', height: c.h + 'px', '--tilt': c.it.tilt + 'deg', zIndex: grid.active.value === c.it.id ? 9999 : c.it.z, fontSize: fs.toFixed(1) + 'px' }
}

// ── What a card shows ───────────────────────────────────────────────────────
/** A print: the picture's own shape, as large as the cell(s) allow, a white border, room for the caption. */
function printStyle(c: Card, p: Photo) {
    const icon = c.look === 'tiny', b = icon ? 3 : clamp(Math.min(c.w, c.h) * 0.05, 4, 10)
    const capH = c.look === 'full' && p.caption ? clamp(c.h * 0.14, 16, 30) : 0
    const k = Math.min((c.w - 2 * b) / Math.max(1, p.w), (c.h - 2 * b - capH) / Math.max(1, p.h))
    const w = p.w * k + 2 * b, h = p.h * k + 2 * b + capH
    return { width: w + 'px', height: h + 'px', left: (c.w - w) / 2 + 'px', top: (c.h - h) / 2 + 'px', padding: `${b}px ${b}px ${b + capH}px`, '--capH': capH + 'px' }
}
const top = (s: Stack): Note => desk.activeNote(s)
const prog = (s: Stack) => { const p = progress(top(s)); return p ? `${p.done}/${p.all} ✓` : '' }
const dueOf = (x: Stack | Group) => dueInfo(x.due)
const members = (g: Group) => desk.d.value.stacks.filter(s => s.group === g.id).length
const groupColors = (g: Group) => { const c = desk.d.value.stacks.filter(s => s.group === g.id).slice(0, 3).map(s => s.color); return c.length ? c : ['chalk'] }
function previewLines(s: Stack, h: number) {
    const n = top(s), out: { text: string; done: boolean }[] = []
    let skipped = !!n.title?.trim()   // with its own title, the first line is content
    const max = clamp(Math.floor((h - 78) / 17), 1, 30)   // 0.2.5: as many as the card's height holds
    for (const b of n.blocks) {
        if (b.t === 'table') {
            for (const r of b.rows.slice(0, 3)) { const t = r.map(h => textOf(h).trim()).filter(Boolean).join(' · '); if (t) out.push({ text: '▦ ' + t, done: false }) }
            if (out.length >= max) break
            continue
        }
        if (!isText(b)) { out.push({ text: b.t === 'img' ? '▣ ' + tr('Picture') : '✎ ' + tr('Sketch'), done: false }); continue }
        const t = textOf(b.html).trim(); if (!t) continue
        if (!skipped) { skipped = true; continue }
        const ind = ' '.repeat(Math.min(b.lvl || 0, 3))
        const mk = b.t === 'c' ? (b.checked ? '☑ ' : '☐ ') : b.t === 'b' ? '• ' : b.t === 'n' ? '– ' : ''
        out.push({ text: ind + mk + t, done: !!b.checked })
        if (out.length >= max) break
    }
    return out
}
function ariaOf(it: Item) {
    // CHANGED (0.9.2): in the language shown, a list of facts (each one whole)
    if (it.kind === 'photo') return it.caption ? tr('Picture: {caption}. Open it to see it large and draw on it', { caption: it.caption }) : tr('Picture. Open it to see it large and draw on it')
    const d = dueOf(it), due = d ? [tr('due {date}', { date: d.long })] : []
    if (it.kind === 'group') return [tr('Group {name}', { name: it.name }), tn('{count} stack', '{count} stacks', members(it)), ...due].join(', ')
    return [it.name, tn('{count} note', '{count} notes', it.notes.length), ...it.flags.map(f => tr(FLAG_NAMES[f])), ...due].join(', ')
}

// ── Pages ───────────────────────────────────────────────────────────────────
function goPage(p: number) { desk.setPage(clamp(p, 0, pageCount.value - 1)) }
function flip(dir: number) { const p = clamp(page.value + dir, 0, pageCount.value - 1); if (p !== page.value) desk.setPage(p) }
let wheelT = 0
function onWheel(e: WheelEvent) {
    if (pageCount.value < 2 || grid.active.value) return
    const now = Date.now(); if (now - wheelT < 450 || Math.abs(e.deltaY) < 20) return
    wheelT = now; flip(e.deltaY > 0 ? 1 : -1)
}
function onKey(e: KeyboardEvent) {
    if (e.defaultPrevented || e.target !== boardEl.value) return
    if (e.key === 'Escape' && group.value) { e.preventDefault(); desk.leaveGroup() }
}

// ── Opening, double-click, right-click ──────────────────────────────────────
function openItem(it: Item) { if (it.kind === 'group') desk.openGroup(it.id); else if (it.kind === 'photo') desk.openPhoto(it.id); else desk.openStack(it.id) }
function local(e: { clientX: number; clientY: number }) {
    const r = boardEl.value!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
}
function onDbl(e: MouseEvent) {
    if ((e.target as HTMLElement).closest('.cb-item, .cb-crumbs, .cb-pager')) return
    const g = desk.geo.value, p = local(e)
    desk.used('new-here')
    const free = desk.d.value.snap === e.altKey
    const s = free
        ? desk.addStack(null, { place: { free: { page: page.value, x: clamp((p.x - g.ox) / g.cell - 0.5, 0, g.cols - 1), y: clamp((p.y - g.oy) / g.cell - 0.5, 0, g.rows - 1) } } })
        : desk.addStack(null, {}, cellAt(g, page.value, p.x, p.y))
    desk.openStack(s.id)
}
function onCtx(e: MouseEvent) {
    e.preventDefault()
    const el = (e.target as HTMLElement).closest<HTMLElement>('.cb-item')
    desk.used('menu')
    if (el) {
        const it = desk.itemById(el.dataset.id!)
        if (it?.kind === 'group') sh.menus.openGroup(e, it); else if (it?.kind === 'photo') sh.menus.openPhoto(e, it); else if (it) sh.menus.openStack(e, it)
        return
    }
    if ((e.target as HTMLElement).closest('.cb-crumbs') && group.value) { sh.menus.openGroup(e, group.value); return }
    const p = local(e)
    sh.menus.openBoard(e, cellAt(desk.geo.value, page.value, p.x, p.y))
}

// ── Dragging a stack or a group, resizing ───────────────────────────────────
// 0.8.0: GEM Layer's useGridArrange: the pace, the motion and the landing place of Edit Layout; the others stay on their
// page while there's room, and going to another one takes EDGE_MS (a bar fills on them). What is the board's own: the
// spots it uses itself (`over`: pile, swap, free, the way out of a group, a page's dot) and turning pages at the edges.
type Target = { mode: 'pile' | 'swap'; id: string } | { mode: 'free' | 'crumb' } | { mode: 'dot'; page: number }
const edge = ref(0)
/** How long a stack is held against an edge before the page turns (the edge's bar fills meanwhile). */
const EDGE_MS = 1100
/** Where in the card the pointer took it, and the card's width. */
let taken = { x: 0, y: 0, w: 0 }
let edgeT: ReturnType<typeof setTimeout> | null = null, dotT: ReturnType<typeof setTimeout> | null = null, lastDot: number | null = null

const grid = useGridArrange<Target>({
    el: boardEl,
    items: () => [...L.value.rects].map(([id, rect]) => ({ id, rect })),
    columns: () => desk.geo.value.cols,
    cell: () => { const g = desk.geo.value; return { width: g.cell, height: g.cell, gap: 0, left: g.ox, top: g.oy, inset: cardPad(g) } },
    pages: { rows: () => desk.geo.value.rows, current: () => page.value, waitMs: EDGE_MS },
    limits: id => {
        const g = desk.geo.value, r = L.value.rects.get(id)
        return r && { maxCols: g.cols - r.col, maxRows: (Math.floor(r.row / g.rows) + 1) * g.rows - r.row }
    },
    over,
    onDrop: dropped,
    onCommit: (rects, { id, kind }) => {
        const it = desk.itemById(id)!
        it.place = { rect: { ...rects.get(id)! } }
        desk.commitView(rects, desk.geo.value.cols)
        if (kind === 'move') finish(it)
        else desk.used('resize')
    },
})
const dragged = computed(() => (grid.kind.value === 'move' ? grid.active.value : null))
/** While arranging and a moment after: the cards' own move is GEM Layer's (corkboard.css: no left / top transition). */
const arranging = ref(false)
let arrangingT: ReturnType<typeof setTimeout> | undefined
watch(grid.kind, kind => {
    moving.value = kind === 'move'
    if (arrangingT) clearTimeout(arrangingT)
    if (kind) { arranging.value = true; return }
    stopEdge(); stopDot()
    arrangingT = setTimeout(() => { arranging.value = false }, 400)
}, { flush: 'sync' })
function stopEdge() { if (edgeT) clearTimeout(edgeT); edgeT = null; edge.value = 0 }
function stopDot() { if (dotT) clearTimeout(dotT); dotT = null; lastDot = null }

function down(e: PointerEvent, it: Item) {
    const c = (e.currentTarget as HTMLElement).getBoundingClientRect()
    taken = { x: e.clientX - c.left, y: e.clientY - c.top, w: c.width }
    // 0.2.5: an item placed freely keeps its size when it goes back on the grid (and when placed freely again)
    const f = L.value.free.get(it.id), g = desk.geo.value
    grid.move(e, it.id, f && { colSpan: f.w, rowSpan: f.h, col: f.x, row: page.value * g.rows + f.y })
}

/** What the board does with the spot under the pointer itself (null: the others make room). */
function over(ev: PointerEvent, id: string): Target | null {
    const it = desk.itemById(id)!, b = boardEl.value!.getBoundingClientRect()
    const under = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.closest?.('.cb-board') === boardEl.value && n.closest<HTMLElement>('.cb-item')?.dataset.id !== id)
    const other = under?.closest<HTMLElement>('.cb-item')
    const dotEl = under?.closest<HTMLElement>('.cb-pdot')
    atEdges(ev, b)
    if (dotEl) {
        const to = Number(dotEl.dataset.page)
        if (to !== lastDot) { stopDot(); lastDot = to; if (to !== page.value) dotT = setTimeout(() => desk.setPage(to), 380) }
        return { mode: 'dot', page: to }
    }
    stopDot()
    if (under?.closest('.cb-crumb[data-drop]') && it.kind !== 'group') return { mode: 'crumb' }
    const free = desk.d.value.snap === ev.altKey
    if (other) {
        const ob = other.getBoundingClientRect(), to = other.dataset.id!, tKind = other.dataset.kind
        const fx = (ev.clientX - ob.left) / ob.width, fy = (ev.clientY - ob.top) / ob.height
        const middle = fx > 0.25 && fx < 0.75 && fy > 0.25 && fy < 0.75
        if (ev.shiftKey) return { mode: 'swap', id: to }
        if (middle && it.kind === 'stack' && tKind !== 'photo') return { mode: 'pile', id: to }
        if (middle && it.kind === 'photo' && tKind === 'group') return { mode: 'pile', id: to }
        if (middle && tKind === 'group' && it.kind === 'group') return { mode: 'swap', id: to }
    }
    return free ? { mode: 'free' } : null
}
/** The edges: push the stack well past one and hold it there to change page (0.2.4: a third of the card past the edge, or the pointer at the very edge, for EDGE_MS). */
function atEdges(ev: PointerEvent, b: DOMRect) {
    const x = ev.clientX - b.left - taken.x, far = taken.w * 0.33
    const side = -x > far || ev.clientX < b.left + 10 ? -1 : x + taken.w - b.width > far || ev.clientX > b.right - 10 ? 1 : 0
    const to = side < 0 && page.value > 0 ? -1 : side > 0 ? 1 : 0
    if (to !== edge.value) stopEdge()
    edge.value = to
    if (to && !edgeT) edgeT = setTimeout(() => { stopEdge(); const np = clamp(page.value + to, 0, pageCount.value); if (np !== page.value) desk.setPage(np) }, EDGE_MS)
}
function dropped(t: Target, id: string, ev: PointerEvent) {
    const it = desk.itemById(id)!, g = desk.geo.value, rects = L.value.rects
    const rest = new Map(rects); rest.delete(id)
    if (t.mode === 'pile') {
        const to = desk.itemById(t.id)
        if (!to || it.kind === 'group') return
        if (to.kind === 'stack' && it.kind === 'stack') desk.mergeInto(it, to)
        else if (to.kind === 'group') desk.joinGroup(it, to)
        desk.used('pile'); return
    }
    if (t.mode === 'swap') { const to = desk.itemById(t.id); if (to) { desk.swapPlaces(it, to, rects); desk.used('swap'); finish(it) } return }
    if (t.mode === 'crumb') { if (it.kind !== 'group') desk.leaveGroupWith(it); return }
    if (t.mode === 'dot') {
        const rect = placeNew(rest, g.cols, g.rows, t.page)
        it.place = { rect }
        desk.commitView(rest.set(id, rect), g.cols)
        desk.setPage(t.page); finish(it); return
    }
    const b = boardEl.value!.getBoundingClientRect(), pad = cardPad(g), f = L.value.free.get(id), r = rects.get(id)
    const x = ev.clientX - b.left - taken.x - pad - g.ox, y = ev.clientY - b.top - taken.y - pad - g.oy
    it.place = { free: { page: page.value, x: clamp(x / g.cell, 0, g.cols - 1), y: clamp(y / g.cell, 0, g.rows - 1), w: r?.colSpan ?? f?.w ?? DEF_SPAN, h: r?.rowSpan ?? f?.h ?? DEF_SPAN } }
    desk.used('place-free')
    desk.commitView(rest, g.cols); finish(it)
}
function finish(it: Item) { it.z = ++desk.d.value.z; it.tilt = rndTilt(); desk.save(); mark(it.id, 'settling', 450) }

// ── 0.6.0: motion (the skin's: BoardApp.vue's <style skin>; here only which moment each card is in) ─────────
// placed: it has just come onto this page of this view (pinned, made, brought back by Undo); settling: just dropped
// after a drag; removing: being taken off (the store waits for it: desk.leaving); turn-next / turn-prev: the page
// has just turned. Nothing of it changes where anything is; with "reduce motion" GEM Layer plays none of it.
const motion = ref(new Map<string, string>())
function mark(id: string, state: string, ms: number) {
    const m = new Map(motion.value); m.set(id, state); motion.value = m
    setTimeout(() => {
        if (motion.value.get(id) !== state) return
        const n = new Map(motion.value); n.delete(id); motion.value = n
    }, ms)
}
const turning = ref('')
let turningT: ReturnType<typeof setTimeout> | undefined
function cardState(c: Card): string | undefined {
    const s = [dragged.value === c.it.id ? 'lifted' : '', motion.value.get(c.it.id) ?? '',
        desk.leaving.value.has(c.it.id) ? 'removing' : '', turning.value].filter(Boolean)
    return s.length ? s.join(' ') : undefined
}
/** What this view's page showed last: a card that wasn't there has just arrived (not on a page turned to, nor another view). */
let shownView = '', shownPage = -1, shown = new Set<string>()
watch(() => [desk.d.value.board, desk.d.value.group, page.value, cards.value.map(c => c.it.id).join('|')] as const, ([board, grp, p, ids]) => {
    const view = `${board}:${grp ?? ''}`, now = new Set(ids ? ids.split('|') : [])
    if (view === shownView && p !== shownPage && shownPage >= 0) {
        turning.value = p > shownPage ? 'turn-next' : 'turn-prev'
        if (turningT) clearTimeout(turningT)
        turningT = setTimeout(() => { turning.value = '' }, 360)
    } else if (view === shownView && p === shownPage) {
        for (const id of now) if (!shown.has(id) && !arranging.value) mark(id, 'placed', 1000)
    }
    shownView = view; shownPage = p; shown = now
}, { flush: 'post', immediate: true })

/**
 * Resizing from the corner. A stack: cell by cell (1 × 1 to its page). A picture (0.2.5): the handle is on the print's own
 * corner and the print keeps its shape, so a drag always makes it larger or smaller; the cells are the fewest that hold
 * the print at the size the pointer asks for.
 */
function resizeDown(e: PointerEvent, it: Item) {
    const g = desk.geo.value, me = L.value.rects.get(it.id)
    const print = it.kind === 'photo' ? (e.currentTarget as HTMLElement).closest<HTMLElement>('.cb-print')?.getBoundingClientRect() : null
    if (!print || !me) { grid.resize(e, it.id); return }
    const pw = print.width, ph = print.height, pad = 2 * cardPad(g)
    // no larger than the room to the board's right and the page's bottom (else it would gain cells it can't fill)
    const roomW = (g.cols - me.col) * g.cell - pad, roomH = ((Math.floor(me.row / g.rows) + 1) * g.rows - me.row) * g.cell - pad
    grid.resize(e, it.id, 'se', (dx, dy) => {
        // the print's scale: the pointer's move projected on its diagonal; then the cells that hold it at that size
        const k = clamp(1 + (dx * pw + dy * ph) / (pw * pw + ph * ph), 0.05, Math.min(roomW / pw, roomH / ph))
        return { colSpan: Math.max(1, Math.round((pw * k + pad) / g.cell)), rowSpan: Math.max(1, Math.round((ph * k + pad) / g.cell)) }
    })
}

// ── A picture dropped on the board: pinned where it falls (0.2.0) ───────────
function onDragOver(e: DragEvent) { if ([...(e.dataTransfer?.items ?? [])].some(i => i.kind === 'file')) e.preventDefault() }
function onDrop(e: DragEvent) {
    const f = [...(e.dataTransfer?.files ?? [])].find(x => x.type.startsWith('image/'))
    if (!f) return
    e.preventDefault()
    const p = local(e)
    void desk.addPhoto(f, cellAt(desk.geo.value, page.value, p.x, p.y))
}

// ── Hints (fade once learned; the drag's always shows while dragging) ───────
/** A key's name in the hint (shown with v-html: the name is escaped). */
const kbd = (name: string) => `<kbd>${name.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))}</kbd>`
const hint = computed(() => {
    void desk.tick.value
    if (!desk.d.value.hints) return ''
    if (dragged.value) {
        const photo = desk.itemById(dragged.value)?.kind === 'photo'
        // CHANGED (0.9.2): in the language shown; the keys' names too (« Maj »), put where the sentence wants them
        const alt = kbd(tr('Alt')), shift = kbd(tr('Shift'))
        const parts = [desk.d.value.snap ? tr('{key} places freely', { key: alt }) : tr('{key} snaps', { key: alt }), tr('{key} swaps', { key: shift }), ...(photo ? [] : [tr('the middle of a stack piles')])]
        if (!group.value && desk.viewGroups().length) parts.push(tr('a pin groups'))
        if (group.value) parts.push(tr('‹ takes it out'))
        return parts.join(' · ')
    }
    const list: string[] = []
    if (!desk.learned('new-here')) list.push(tr('{key} adds a note', { key: kbd(tr('Double-click')) }))
    if (!desk.learned('menu')) list.push(tr('{key} for options', { key: kbd(tr('Right-click')) }))
    else if (!desk.learned('pin-picture')) list.push(tr('{key} or drop a picture to pin it', { key: kbd(tr('Paste')) }))
    return list.join('<span class="cb-sp"></span>')
})

// ── Size ────────────────────────────────────────────────────────────────────
function remeasure() {
    const el = boardEl.value; if (!el) return
    desk.geo.value = measure(el.clientWidth, el.clientHeight, group.value ? 42 : 0, 30)
    geoKey.value++
}
// 2026-12-03: GEM Layer's observeSize (with the widget's box); was its own ResizeObserver
onMounted(() => remeasure())
observeSize(boardEl, () => { if (!grid.active.value) remeasure() })
onBeforeUnmount(() => { stopEdge(); stopDot(); clearTimeout(arrangingT) })
watch(() => group.value?.id, () => remeasure())

defineExpose({ flip, pages: () => pageCount.value })
</script>
