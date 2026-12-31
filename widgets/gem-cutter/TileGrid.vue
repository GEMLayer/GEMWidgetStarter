<!-- widgets/gem-cutter/TileGrid.vue -->
<!--
    GEM CUTTER 0.1b: one page of tiles (layout.ts). A tile's head holds its parts as tabs; each tab's ⋯ (or a right-click
    on it) offers Detach, Attach to…, Move to page…, Close (GEM Layer's own menu). Arranging (✎ in the bar): drag a
    tile by its head to move it, the others make room; drag its corner to resize it (GEM Layer's useGridArrange).
    Narrow: the page's parts as tabs above one part at a time (one arrangement per page, folded when there's no room).
-->
<template>
    <div ref="root" class="gcut-grid-host">
        <template v-if="narrow">
            <!-- 0.6.4: GEM Layer's tab strip; the problems' count is the tab's note -->
            <gem-tab-strip class="gcut-narrow-tabs" :items="narrowTabs" :active-id="narrowPart" variant="header" overflow="scroll"
                           activation="auto" :label="tr('Parts')" @activate="(k: string) => narrowPart = k as PartId"
                           @menu="(k: string, e: MouseEvent) => partMenu(e, k as PartId)" />
            <section v-if="narrowPart" class="gcut-tile gcut-narrow-tile" data-gem-skin="tile">
                <component :is="components[kindOf(narrowPart)]" :key="narrowPart" :project="project" v-bind="extra(narrowPart)" />
            </section>
            <div v-else class="gcut-empty">{{ tr('This page is empty: ＋ Part adds one.') }}</div>
        </template>
        <div v-else ref="gridEl" class="gcut-grid" :style="gridStyle">
            <section v-for="t in page.tiles" :key="t.id" class="gcut-tile" data-gem-skin="tile" v-bind="grid.item(t.id)">
                <div class="gcut-tile-head gcut-tabbed" data-gem-skin="tile-head" :class="{ grab: arranging }" @pointerdown="grid.move($event, t.id)">
                    <button v-for="k in t.parts" :key="k" type="button" data-gem-skin="tile-tab" :aria-pressed="k === t.active"
                            @pointerdown.stop="grid.move($event, t.id)"
                            @click="emit('change', setActive(layout, t.id, k))" @contextmenu.prevent="partMenu($event, k)">
                        {{ partTitle(k) }}<span v-if="k === 'problems' && errors" class="gcut-count" data-gem-skin="count">{{ errors }}</span>
                    </button>
                    <span class="gcut-grow" />
                    <button type="button" class="gcut-more" data-gem-skin="tile-more" :title="tr('Detach, attach, move, close')" @pointerdown.stop @click="partMenu($event, t.active)">⋯</button>
                </div>
                <div class="gcut-tile-body">
                    <component :is="components[kindOf(t.active)]" :key="t.active" :project="project" v-bind="extra(t.active)" />
                    <div v-if="arranging" class="gcut-arrange-cover" />
                </div>
                <span v-if="arranging" class="gcut-resize" :title="tr('Resize')" @pointerdown.stop="grid.resize($event, t.id)" />
            </section>
            <div v-if="!page.tiles.length" class="gcut-empty gcut-page-empty">{{ tr('This page is empty: ＋ Part adds one.') }}</div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { t as tr } from './words'   // NEW (0.10.0, GEM Layer's V3)
import { computed, inject, ref, watch, type Component } from 'vue'
import { observeSize, useGridArrange } from 'gem/widgets'
import type { WidgetSdk, TabItem } from 'gem/widgets'
import type { Project } from './project'
import {
    COLS, MAX_ROWS, type Layout, type PartKind, type PartId, kindOf, partTitle, newPartId,
    setActive, detach, attach, moveToPage, closePart, setRects, findPart, pageName, placeAlone,
} from './layout'
import Explorer from './Explorer.vue'
import Playground from './Playground.vue'
import SearchPart from './SearchPart.vue'
import PackagesPart from './PackagesPart.vue'
import TerminalTile from './TerminalTile.vue'
import CodeEditor from './CodeEditor.vue'
import PreviewPart from './PreviewPart.vue'
import Problems from './Problems.vue'
import Output from './Output.vue'

const props = defineProps<{ project: Project; layout: Layout; arranging: boolean; narrow: boolean }>()
const emit = defineEmits<{ (e: 'change', l: Layout): void }>()
const sdk = inject<WidgetSdk>('widgetSdk')!
const components: Record<PartKind, Component> = { explorer: Explorer, code: CodeEditor, preview: PreviewPart, problems: Problems, output: Output, playground: Playground, search: SearchPart, packages: PackagesPart, terminal: TerminalTile }

const root = ref<HTMLElement | null>(null)
const height = ref(500)
const GAP = 8
const errors = computed(() => props.project.state.errors.length)

const page = computed(() => props.layout.pages.find(p => p.id === props.layout.page) ?? props.layout.pages[0])
/** The rows that share the height: the saved page's, so a cell keeps its height while a tile is dragged. */
const fitRows = computed(() => Math.max(12, ...page.value.tiles.map(t => t.rect.row + t.rect.rowSpan)))
/** Rows share the height (at least 20 px each: past that, the page scrolls). Layout v2: 24 columns, finer rows. */
const rowH = computed(() => Math.max(20, Math.floor((height.value - GAP * (fitRows.value - 1)) / fitRows.value)))
/** A preview part gets its id (its own options: layout.previews). */
// 0.6.1: the Terminal tile knows when the page is arranged (GEM Layer's terminal, drawn above, covered the handles)
const extra = (id: PartId) => (kindOf(id) === 'preview' ? { partId: id } : kindOf(id) === 'terminal' ? { arranging: props.arranging } : {})
const gridStyle = computed(() => ({
    gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${Math.max(fitRows.value, grid.rowCount.value)}, ${rowH.value}px)`,
    gap: `${GAP}px`,
}))

// Narrow: the page's parts, one at a time
const pageParts = computed<PartId[]>(() => page.value.tiles.flatMap(t => t.parts))
const narrowPart = ref<PartId | null>(null)
const narrowTabs = computed<TabItem[]>(() => pageParts.value.map(k => ({
    id: k,
    title: partTitle(k),
    note: k === 'problems' && errors.value ? String(errors.value) : undefined,
})))
watch(pageParts, ps => { if (!narrowPart.value || !ps.includes(narrowPart.value)) narrowPart.value = ps.includes('code') ? 'code' : ps[0] ?? null }, { immediate: true })

// ── A tab's menu: Detach / Attach to… / Move to page… / Close ──────────────────────────────────────────────────────
async function partMenu(e: MouseEvent, kind: PartId) {
    const ui = sdk.ui?.()
    if (!ui) return
    const l = props.layout
    const at = findPart(l, kind)
    if (!at) return
    const others = at.page.tiles.filter(t => t.id !== at.tile.id)
    const items = [
        { id: 'detach', label: tr('Detach (its own tile)'), disabled: at.tile.parts.length < 2 },
        ...others.map(t => ({ id: `attach:${t.id}`, label: tr('Attach to {parts}', { parts: t.parts.map(partTitle).join(' + ') }) })),
        ...l.pages.filter(p => p.id !== at.page.id).map(p => ({ id: `page:${p.id}`, label: tr('Move to page {page}', { page: pageName(l, p) }) })),
        ...(kindOf(kind) === 'preview' ? [{ id: 'another', label: tr('Another preview here'), disabled: !newPartId(l, 'preview'), title: tr('A second preview on this page (each has its own placement)') }] : []),
        { id: 'close', label: tr('Close {part}', { part: partTitle(kind) }) },
    ]
    const id = await ui.menu(e, items, { label: partTitle(kind) })
    if (!id) return
    if (id === 'another') { const nid = newPartId(l, 'preview'); if (nid) emit('change', placeAlone(l, nid, at.page.id)); return }
    if (id === 'detach') emit('change', detach(l, kind))
    else if (id === 'close') emit('change', closePart(l, kind))
    else if (id.startsWith('attach:')) emit('change', attach(l, kind, id.slice(7)))
    else if (id.startsWith('page:')) emit('change', moveToPage(l, kind, id.slice(5)))
}

// ── Arranging: drag a tile by its head, resize from its corner (the hubs' engine) ──────────────────────────────────
// 0.9.1: GEM Layer's useGridArrange: the pace, the motion and the landing place of Edit Layout
const gridEl = ref<HTMLElement | null>(null)
const grid = useGridArrange({
    el: gridEl,
    items: () => page.value.tiles,
    columns: () => COLS,
    cell: () => ({ height: rowH.value, gap: GAP }),
    rows: () => fitRows.value,
    limits: () => ({ maxRows: MAX_ROWS }),
    enabled: () => props.arranging,
    onCommit: rects => emit('change', setRects(props.layout, page.value.id, rects)),
})

// 2026-12-03: GEM Layer's observeSize (with the widget's box)
observeSize(root, (_s, el) => { height.value = (el as HTMLElement).clientHeight })
</script>
