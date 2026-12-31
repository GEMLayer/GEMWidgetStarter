<!-- widgets/monitor/TilesView.vue -->
<!--
    The grid's tiles: one gauge, graph or list each, on a grid of cells arranged by GEM Layer, as a hub (useGridArrange).
    ✎ arranges them: drag a tile to move it (the others make room), its corner to resize it, × to remove it, ＋ to add one (✓ the kinds already on the page: picking one removes it).
    Pages: several layouts, switched with the radio pills at the bottom (a colour, a name if you give one); while
    arranging, ＋ adds a page, the current one is renamed, recoloured or removed there.
    Saved in this copy's view (view.pages, view.page); two monitors in one hub show different tiles and share the
    readings. Only the current page's sets are read (store.need).
-->
<template>
    <div class="gm-tiles" data-gem-skin="tiles" :data-gem-state="arranging ? 'arranging' : undefined" ref="rootEl">
        <!-- the bar, on top like the details' (its ☰ where their ▦ is: the two swap in place): the pages (when there
             are several, or while arranging), then the tools; never over a tile -->
        <div v-if="store.st.state === 'ready'" class="gm-pages" data-gem-skin="bar">
            <div v-if="showPages" class="gm-pages-list" role="radiogroup" :aria-label="tr('Pages')" @keydown="pageKeys">
                <!-- 1.3.1: the page buttons are a skin's (page, page-dot), each in its own colour (--my-page: a colour from data) -->
                <button v-for="(pg, i) in pages" :key="pg.id" type="button" role="radio" class="gm-page" data-gem-skin="page"
                        :data-gem-state="pg.id === current.id ? 'current' : undefined" :aria-checked="pg.id === current.id"
                        :tabindex="pg.id === current.id ? 0 : -1" v-gem-tooltip="pageTitle(pg, i)" :aria-label="pageTitle(pg, i)"
                        :style="{ '--my-page': PAGE_COLORS[pg.color % PAGE_COLORS.length] }" @click="goPage(pg.id)">
                    <span class="gm-page-dot" data-gem-skin="page-dot" data-gem-skin-decor :data-gem-state="pg.id === current.id ? 'filled' : undefined"></span><span v-if="pg.name" class="gm-page-name">{{ pg.name }}</span>
                </button>
            </div>
            <template v-if="arranging">
                <span class="gm-pages-sep"></span>
                <button type="button" class="gm-ib gm-page-color" data-gem-skin="icon-button" v-gem-tooltip="tr('This page’s colour')" :aria-label="tr('This page’s colour')"
                        :style="{ '--my-page': PAGE_COLORS[current.color % PAGE_COLORS.length] }" @click="recolor"><span class="gm-page-dot" data-gem-skin="page-dot" data-gem-skin-decor data-gem-state="filled"></span></button>
                <input v-model="nameDraft" class="gm-input gm-page-input" maxlength="24" :placeholder="tr('Name (optional)')"
                       :aria-label="tr('This page’s name')" @change="rename(nameDraft)" @keydown.enter="($event.target as HTMLInputElement).blur()"
                       @keydown.escape.stop="nameDraft = current.name; ($event.target as HTMLInputElement).blur()" />
                <button v-if="pages.length > 1" type="button" class="gm-ib" data-gem-skin="icon-button" v-gem-tooltip="tr('Remove this page')" :aria-label="tr('Remove this page')" @click="removePage">🗑</button>
                <button v-if="pages.length < MAX_PAGES" type="button" class="gm-ib" data-gem-skin="icon-button" v-gem-tooltip="tr('Add a page')" :aria-label="tr('Add a page')" @click="addPage">＋ {{ tr('Page') }}</button>
            </template>
            <span class="gm-spacer"></span>
            <span class="gm-tiles-tools">
                <button v-if="recorder && recorder.st.state !== 'idle'" type="button" class="gm-ib gm-tb-rec" data-gem-skin="icon-button.clock" :data-gem-state="recorder.st.state === 'done' ? 'done' : undefined"
                        v-gem-tooltip="recorder.st.state === 'recording' ? tr('Recording (the details: stop, markers)') : tr('A recording waits to be saved')"
                        @click="emit('details')"><span v-if="recorder.st.state === 'recording'" class="gm-rec-dot"></span>{{ recorder.st.state === 'recording' ? recClock : '💾' }}</button>
                <button v-if="arranging" ref="addBtn" type="button" class="gm-ib" data-gem-skin="icon-button" v-gem-tooltip="tr('Tiles on this page')" :aria-label="tr('Tiles on this page')" @click="addTile">＋</button>
                <button type="button" class="gm-ib" data-gem-skin="icon-button" :data-gem-state="arranging ? 'on' : undefined" v-gem-tooltip="arranging ? tr('Done') : tr('Arrange the tiles and pages')"
                        :aria-label="arranging ? tr('Done') : tr('Arrange the tiles')" @click="arranging = !arranging">{{ arranging ? '✓' : '✎' }}</button>
                <button type="button" class="gm-ib gm-corner" data-gem-skin="icon-button" v-gem-tooltip="tr('Details (tabs: overview, processes, GEM Layer)')"
                        :aria-label="tr('Details')" @click="arranging = false; emit('details')">☰</button>
            </span>
        </div>

        <div v-if="store.st.state !== 'ready'" class="gm-empty">
            <template v-if="store.st.state === 'declined'">
                <p>{{ tr('GEM Monitor needs your permission to see this computer’s resources.') }}</p>
                <button type="button" class="gm-btn" @click="store.retry()">{{ tr('Allow…') }}</button>
            </template>
            <p v-else-if="store.st.state === 'unavailable' || store.st.state === 'no-api'">{{ store.st.reason || tr('Not available on this system yet.') }}</p>
            <span v-else class="gm-dim">{{ tr('Reading…') }}</span>
        </div>

        <div v-else ref="gridEl" class="gm-tiles-grid" :style="gridStyle">
            <div v-for="t in placed" :key="t.id" class="gm-tile" :class="'k-' + t.kind" data-gem-skin="tile" :data-gem-state="grid.active.value === t.id ? 'dragging' : undefined"
                 v-bind="grid.item(t.id)" @pointerdown="grid.move($event, t.id)">
                <!-- NEW (1.6.0): a temperature gauge (°C, 0–100, the red zone from 85 °C); the reading's source in its tooltip -->
                <template v-if="t.kind === 'cpu-temp' || t.kind === 'gpu-temp'">
                    <Gauge v-gem-tooltip="tempTip(t.kind)" :value="tempOf(t.kind)?.celsius ?? 0" :label="tr(GAUGE_LABEL[t.kind] ?? '')" :text="tempText(t.kind)" :size="gaugeSize(t.rect)" :red-from="85" />
                    <div v-if="t.rect.colSpan > 1 || t.rect.rowSpan > 1" class="gm-tile-sub" v-gem-tooltip="tempTip(t.kind)">{{ tempSub(t.kind) }}</div>
                </template>
                <!-- a gauge -->
                <template v-else-if="t.kind === 'cpu' || t.kind === 'ram' || t.kind === 'gpu' || t.kind === 'self' || t.kind === 'follow'">
                    <Gauge :value="gaugeValue(t.kind)" :label="t.kind === 'follow' ? (followName().slice(0, 11) || tr('Followed')) : tr(GAUGE_LABEL[t.kind] ?? '')" :text="gaugeText(t.kind)" :size="gaugeSize(t.rect)" />
                    <div v-if="t.rect.colSpan > 1 || t.rect.rowSpan > 1" class="gm-tile-sub" v-gem-tooltip="tileSub(t.kind)">{{ tileSub(t.kind) }}</div>
                </template>
                <!-- a graph: its title and value, what it is behind it (the processor's name, the memory in use…) -->
                <template v-else-if="isGraph(t.kind)">
                    <div class="gm-tile-head"><span>{{ tr(GRAPH_TITLE[t.kind] ?? '') }}</span><b>{{ graphText(t.kind, t.rect.colSpan < 2) }}</b></div>
                    <div class="gm-tile-bg" v-gem-tooltip="graphInfo(t.kind)">{{ graphInfo(t.kind) }}</div>
                    <Spark :values="graph(t.kind)[0]" :values2="graph(t.kind)[1]" :tick="tick" :max="graphMax(t.kind)" :color="graphColor(t.kind)" class="gm-tile-spark"
                           selectable :format="graphFormat(t.kind)" />
                </template>
                <!-- the cores -->
                <template v-else-if="t.kind === 'cores'">
                    <div class="gm-tile-head"><span>{{ tr('Cores') }}</span><b>{{ s?.cpu?.cores.length ?? 0 }}</b></div>
                    <CoreStrip :cores="s?.cpu?.cores ?? []" :columns="coreColumns(t.rect)" class="gm-tile-cores" />
                </template>
                <!-- the busiest programs -->
                <template v-else-if="t.kind === 'top'">
                    <div class="gm-tile-head"><span>{{ tr('Busiest programs') }}</span></div>
                    <div v-if="store.st.processesDenied" class="gm-tile-ask">
                        <button type="button" class="gm-btn" @pointerdown.stop @click="store.retry(true)">{{ tr('Allow…') }}</button>
                    </div>
                    <ol v-else class="gm-top">
                        <li v-for="p in topProcs(t.rect)" :key="p.pid" v-gem-tooltip="`${p.name} (pid ${p.pid})`">
                            <span class="gm-top-name">{{ p.name }}</span><b>{{ percent(p.cpu, 1) }}</b><span class="gm-dim">{{ bytes(p.priv, 0) }}</span>
                        </li>
                    </ol>
                </template>
                <!-- GEM Layer's processes (itself, its web view's) -->
                <template v-else-if="t.kind === 'gem'">
                    <div class="gm-tile-head"><span>{{ tr('GEM Layer’s processes') }}</span><b>{{ s?.self?.count ?? 0 }}</b></div>
                    <ol class="gm-top">
                        <li v-for="p in gemProcs(t.rect)" :key="p.pid" v-gem-tooltip="`${p.name} (pid ${p.pid})`">
                            <span class="gm-top-name">{{ p.name }}</span><b>{{ percent(p.cpu, 1) }}</b><span class="gm-dim">{{ bytes(p.priv, 0) }}</span>
                        </li>
                    </ol>
                </template>

                <template v-if="arranging">
                    <button type="button" class="gm-tile-x" data-gem-skin="icon-button.remove" v-gem-tooltip="tr('Remove this tile')" :aria-label="tr('Remove this tile')" @pointerdown.stop @click="remove(t.id)">×</button>
                    <span class="gm-tile-grip" v-gem-tooltip="tr('Resize')" @pointerdown.stop="grid.resize($event, t.id)"></span>
                </template>
            </div>
            <div v-if="!placed.length" class="gm-empty gm-tiles-none">
                <p>{{ tr('No tiles on this page.') }}</p>
                <button v-if="pages.length === 1" type="button" class="gm-btn" @click="resetTiles">{{ tr('Put the usual ones back') }}</button>
                <span v-else class="gm-dim">{{ tr('✎ then ＋ adds some.') }}</span>
            </div>
        </div>

        <InlineMenu :menu="imenu" />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, inject, onBeforeUnmount } from 'vue'
import { gridSnapshot, gridFirstFree, useGridArrange, observeSize, gridBandOf, gridBandLayout, gridBandSave } from 'gem/widgets'
import type { WidgetSdk, MonitorSet, GridRect, GridSizeLimits, GridBand, GridBandLayouts } from 'gem/widgets'
import Gauge from './Gauge.vue'
import Spark from './Spark.vue'
import CoreStrip from './CoreStrip.vue'
import { pct, bytes, rate, clock, followTree, cpuTempOf, gpuTempOf, type Store } from './store'
// CHANGED (1.11.2): its words too; tr, as `t` is a tile in this file (the template's v-for, the loops)
import { t as tr, tn, words, percent } from './words'
import type { Recorder } from './recorder'
import InlineMenu from './InlineMenu.vue'
import { useInlineMenu, type InlineMenuItem } from './inlineMenu'

export type TileKind = 'cpu' | 'cpu-graph' | 'cores' | 'ram' | 'ram-graph' | 'gpu' | 'gpu-graph' | 'disk' | 'net'
    | 'self' | 'self-graph' | 'self-mem' | 'gem' | 'top' | 'follow' | 'follow-graph'
    // NEW (1.6.0): temperatures
    | 'cpu-temp' | 'gpu-temp' | 'temp-graph'
export type Tile = { id: string; kind: TileKind; rect: GridRect }
/** CHANGED (1.9.0): a layout per size band (GEM Layer's gridBandLayout: narrow up to 4 columns, medium to 8, wide). */
export type TilePage = { id: string; name: string; color: number; layouts: GridBandLayouts<Tile> }
export type TileLayout = { pages: TilePage[]; page: string }

const props = defineProps<{
    store: Store
    /** The saved pages (this copy's view.pages; view.tiles, 0.2.0's single page, is read too); absent: the usual ones. */
    pages?: unknown
    legacyTiles?: unknown
    /** The page shown (view.page). */
    page?: string
    onSave?: (layout: TileLayout) => void
    /** This copy's recorder: its clock in the bar while it records. */
    recorder?: Recorder
    /** 1.0.2 (2026-11-14): GEM Layer's text scale (placement.size.textScale; 2 at 200 % Text size). */
    textScale?: number
}>()
const emit = defineEmits<{ (e: 'details'): void }>()

const sdk = inject<WidgetSdk>('widgetSdk')!
const ui = sdk.ui!()
const store = props.store
const rootEl = ref<HTMLElement | null>(null)
/** The ＋ menu, drawn inside the widget (✓ on this page, a fainter ✓ on another: more than the shell's plain menus). */
const imenu = useInlineMenu(() => rootEl.value)
const addBtn = ref<HTMLElement | null>(null)
const arranging = ref(false)
const width = ref(600)
const height = ref(400)

/** A column is at least CELL_W wide; rows share the height (MIN_H to MAX_H each), so the usual tiles fit without a scrollbar. */
const CELL_W = 150, MIN_H = 96, MAX_H = 360, GAP = 6, PAD = 6, PAGES_H = 33   // 1.8.0: MAX_H 360 (was 230: a 3-row page left a tall hub's bottom empty)
/** 1.0.2 (2026-11-14): the sizes above that hold text (a cell's width and height, the pages bar, a tile's head) are at
 *  100 % text: times the text scale, so at large text the cells grow and fewer columns fit (was: text over text). */
const textK = computed(() => props.textScale && props.textScale > 0 ? props.textScale : 1)
const KINDS: TileKind[] = ['cpu', 'cpu-graph', 'cores', 'ram', 'ram-graph', 'gpu', 'gpu-graph', 'cpu-temp', 'gpu-temp', 'temp-graph', 'disk', 'net', 'top', 'follow', 'follow-graph', 'self', 'self-graph', 'self-mem', 'gem']
// CHANGED (1.11.2): kept in English, translated where shown (tr(TITLES[k]), tr(GRAPH_TITLE[k]), tr(GAUGE_LABEL[k]))
const TITLES: Record<TileKind, string> = {
    cpu: words('CPU gauge'), 'cpu-graph': words('CPU graph'), cores: words('Cores'), ram: words('Memory gauge'), 'ram-graph': words('Memory graph'), gpu: words('GPU gauge'),
    'gpu-graph': words('GPU graph'), disk: words('Disks graph'), net: words('Network graph'), top: words('Busiest programs'),
    self: words('GEM Layer gauge'), 'self-graph': words('GEM Layer CPU graph'), 'self-mem': words('GEM Layer memory graph'), gem: words('GEM Layer’s processes'),
    follow: words('Followed program gauge'), 'follow-graph': words('Followed program graph'),
    'cpu-temp': words('CPU temperature gauge'), 'gpu-temp': words('GPU temperature gauge'), 'temp-graph': words('Temperatures graph'),
}
const GRAPH_TITLE: Partial<Record<TileKind, string>> = {
    'cpu-graph': words('CPU'), 'ram-graph': words('Memory'), 'gpu-graph': words('GPU'), disk: words('Disks'), net: words('Network'), 'self-graph': words('GEM Layer CPU'), 'self-mem': words('GEM Layer memory'),
    'follow-graph': words('Followed'), 'temp-graph': words('Temperatures'),
}
const GRAPHS: TileKind[] = ['cpu-graph', 'ram-graph', 'gpu-graph', 'disk', 'net', 'self-graph', 'self-mem', 'follow-graph', 'temp-graph']
const isGraph = (k: TileKind) => GRAPHS.includes(k)
const GAUGE_LABEL: Partial<Record<TileKind, string>> = { cpu: words('CPU'), ram: words('Memory'), gpu: words('GPU'), self: 'GEM Layer', follow: words('Followed'), 'cpu-temp': words('CPU temp'), 'gpu-temp': words('GPU temp') }
const SETS: Record<TileKind, MonitorSet[]> = {
    cpu: ['cpu'], 'cpu-graph': ['cpu'], cores: ['cpu'], ram: ['memory'], 'ram-graph': ['memory'], gpu: ['gpu'], 'gpu-graph': ['gpu'],
    disk: ['disks'], net: ['network'], self: ['self'], 'self-graph': ['self'], 'self-mem': ['self'], gem: ['self'], top: ['processes'],
    // the followed program comes with the watch's pid (store.follow): nothing more to read
    follow: [], 'follow-graph': [],
    // 1.6.0: the GPU's temperature comes with its sensors (the gpu set), the system's with temps
    'cpu-temp': ['temps'], 'gpu-temp': ['gpu'], 'temp-graph': ['temps', 'gpu'],
}
const GAUGE_LIMITS: GridSizeLimits = { maxCols: 3, maxRows: 3 }
const GRAPH_LIMITS: GridSizeLimits = { maxRows: 3 }
const LIMITS: Record<TileKind, GridSizeLimits> = {
    cpu: GAUGE_LIMITS, ram: GAUGE_LIMITS, gpu: GAUGE_LIMITS, self: GAUGE_LIMITS, follow: GAUGE_LIMITS, 'follow-graph': GRAPH_LIMITS,
    'cpu-graph': GRAPH_LIMITS, 'ram-graph': GRAPH_LIMITS, 'gpu-graph': GRAPH_LIMITS, disk: GRAPH_LIMITS, net: GRAPH_LIMITS,
    'self-graph': GRAPH_LIMITS, 'self-mem': GRAPH_LIMITS, cores: { maxRows: 3 },
    top: { minCols: 2, minRows: 1, maxRows: 4 }, gem: { minCols: 2, minRows: 1, maxRows: 4 },
    'cpu-temp': GAUGE_LIMITS, 'gpu-temp': GAUGE_LIMITS, 'temp-graph': GRAPH_LIMITS,
}
/** New tiles: a graph or a list two columns wide (narrower works: it's only cramped). */
const NEW_COLS: Partial<Record<TileKind, number>> = { 'temp-graph': 2, 'follow-graph': 2, cores: 2, 'cpu-graph': 2, 'ram-graph': 2, 'gpu-graph': 2, disk: 2, net: 2, 'self-graph': 2, 'self-mem': 2, top: 2, gem: 2 }
const PAGE_COLORS = ['#5aa9d6', '#b07ee8', '#6fc28b', '#e0a84a', '#e36f8f', '#4fc1c1', '#d8d25a', '#9a9aa6']
const MAX_PAGES = 8
const r = (col: number, row: number, colSpan = 1, rowSpan = 1): GridRect => ({ col, row, colSpan, rowSpan })
const USUAL_GEM: Array<{ kind: TileKind; rect: GridRect }> = [
    { kind: 'self', rect: r(0, 0) }, { kind: 'self-graph', rect: r(1, 0, 3) },
    { kind: 'gem', rect: r(0, 1, 2, 2) }, { kind: 'self-mem', rect: r(2, 1, 2, 2) },
]
const USUAL: Array<{ kind: TileKind; rect: GridRect }> = [
    { kind: 'cpu', rect: { col: 0, row: 0, colSpan: 1, rowSpan: 1 } },
    { kind: 'cores', rect: { col: 1, row: 0, colSpan: 2, rowSpan: 1 } },
    { kind: 'ram', rect: { col: 3, row: 0, colSpan: 1, rowSpan: 1 } },
    { kind: 'cpu-graph', rect: { col: 0, row: 1, colSpan: 2, rowSpan: 1 } },
    { kind: 'net', rect: { col: 2, row: 1, colSpan: 2, rowSpan: 1 } },
    { kind: 'disk', rect: { col: 0, row: 2, colSpan: 2, rowSpan: 1 } },
    { kind: 'gpu', rect: { col: 2, row: 2, colSpan: 1, rowSpan: 1 } },
    { kind: 'self', rect: { col: 3, row: 2, colSpan: 1, rowSpan: 1 } },
]
let seq = 0
const newId = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`

const cols = computed(() => Math.max(1, Math.min(12, Math.floor((width.value - 2 * PAD + GAP) / (CELL_W * textK.value + GAP)))))

const fresh = (list: Array<{ kind: TileKind; rect: GridRect }>): Tile[] => list.map(u => ({ id: newId(), kind: u.kind, rect: { ...u.rect } }))
// NEW (1.9.0, 2026-12-22, Guillaume: "more graphs when there's more space"): the usual pages per size band. Medium
// (8 columns) adds the memory graph; wide (12) the GPU, its graph, the temperatures and the busiest programs, the
// cores and the graphs wider. Narrow is the usual 4-column page of before.
const USUAL_M: Array<{ kind: TileKind; rect: GridRect }> = [
    { kind: 'cpu', rect: r(0, 0, 2) }, { kind: 'cores', rect: r(2, 0, 4) }, { kind: 'ram', rect: r(6, 0, 2) },
    { kind: 'cpu-graph', rect: r(0, 1, 4) }, { kind: 'ram-graph', rect: r(4, 1, 4) },
    { kind: 'net', rect: r(0, 2, 3) }, { kind: 'disk', rect: r(3, 2, 3) }, { kind: 'gpu', rect: r(6, 2, 2) },
]
const USUAL_W: Array<{ kind: TileKind; rect: GridRect }> = [
    { kind: 'cpu', rect: r(0, 0, 2) }, { kind: 'cores', rect: r(2, 0, 4) }, { kind: 'ram', rect: r(6, 0, 2) },
    { kind: 'gpu', rect: r(8, 0, 2) }, { kind: 'cpu-temp', rect: r(10, 0, 2) },
    { kind: 'cpu-graph', rect: r(0, 1, 4) }, { kind: 'ram-graph', rect: r(4, 1, 4) }, { kind: 'gpu-graph', rect: r(8, 1, 4) },
    { kind: 'net', rect: r(0, 2, 3) }, { kind: 'disk', rect: r(3, 2, 3) }, { kind: 'temp-graph', rect: r(6, 2, 3) }, { kind: 'top', rect: r(9, 2, 3) },
]
const USUAL_GEM_M: Array<{ kind: TileKind; rect: GridRect }> = [
    { kind: 'self', rect: r(0, 0, 2) }, { kind: 'self-graph', rect: r(2, 0, 6) },
    { kind: 'gem', rect: r(0, 1, 4, 2) }, { kind: 'self-mem', rect: r(4, 1, 4, 2) },
]
const USUAL_GEM_W: Array<{ kind: TileKind; rect: GridRect }> = [
    { kind: 'self', rect: r(0, 0, 2) }, { kind: 'self-graph', rect: r(2, 0, 5) }, { kind: 'self-mem', rect: r(7, 0, 5) },
    { kind: 'gem', rect: r(0, 1, 7, 2) }, { kind: 'top', rect: r(7, 1, 5, 2) },
]
const usualOverview = (): GridBandLayouts<Tile> => ({ narrow: fresh(USUAL), medium: fresh(USUAL_M), wide: fresh(USUAL_W) })
const usualGem = (): GridBandLayouts<Tile> => ({ narrow: fresh(USUAL_GEM), medium: fresh(USUAL_GEM_M), wide: fresh(USUAL_GEM_W) })
const usualPages = (): TilePage[] => [
    // CHANGED (1.11.2): named in the language shown when they're made (then the user's own names)
    { id: newId(), name: tr('Overview'), color: 0, layouts: usualOverview() },
    { id: newId(), name: 'GEM Layer', color: 1, layouts: usualGem() },
]

/** The same kinds at the same places (ids aside). */
function sameTiles(list: Tile[], usual: Array<{ kind: TileKind; rect: GridRect }>): boolean {
    const key = (k: string, x: GridRect) => `${k}@${x.col},${x.row},${x.colSpan},${x.rowSpan}`
    const a = list.map(t => key(t.kind, t.rect)).sort(), b = usual.map(u => key(u.kind, u.rect)).sort()
    return a.length === b.length && a.every((v, i) => v === b[i])
}

/**
 * 1.9.0: a page saved before the bands (one list of tiles): an unchanged usual page gets the usual layouts for every
 * band; another, its tiles as the band they were arranged for (the columns they reach).
 */
function migrate(tiles: Tile[]): GridBandLayouts<Tile> {
    if (sameTiles(tiles, USUAL)) return usualOverview()
    if (sameTiles(tiles, USUAL_GEM)) return usualGem()
    const used = Math.max(1, ...tiles.map(t => t.rect.col + t.rect.colSpan))
    return { [gridBandOf(used)]: tiles }
}

function cleanLayouts(v: unknown): GridBandLayouts<Tile> | null {
    if (!v || typeof v !== 'object') return null
    const out: GridBandLayouts<Tile> = {}
    for (const b of ['narrow', 'medium', 'wide'] as GridBand[]) {
        const list = (v as any)[b]
        if (Array.isArray(list)) out[b] = clean(list)
    }
    return Object.keys(out).length ? out : null
}

/** The saved pages, checked (they come from the view: anything odd is dropped). 0.2.0's single list becomes one page. */
function cleanPages(pages: unknown, legacy: unknown): TilePage[] {
    if (!Array.isArray(pages)) return Array.isArray(legacy) ? [{ id: newId(), name: '', color: 0, layouts: migrate(clean(legacy)) }] : usualPages()
    const out: TilePage[] = []
    for (const p of pages as any[]) {
        if (!p || typeof p.id !== 'string') continue
        out.push({ id: p.id.slice(0, 40), name: typeof p.name === 'string' ? p.name.slice(0, 24) : '',
            color: Math.abs(Math.floor(Number(p.color) || 0)) % PAGE_COLORS.length, layouts: cleanLayouts(p.layouts) ?? migrate(clean(p.tiles)) })
        if (out.length >= MAX_PAGES) break
    }
    return out.length ? out : usualPages()
}

function clean(list: unknown): Tile[] {
    if (!Array.isArray(list)) return []
    const out: Tile[] = []
    for (const t of list as any[]) {
        if (!t || !KINDS.includes(t.kind) || typeof t.id !== 'string') continue
        const r = t.rect ?? {}
        const n = (v: any, min: number) => Math.max(min, Math.floor(Number(v) || 0))
        out.push({ id: t.id.slice(0, 40), kind: t.kind, rect: { col: n(r.col, 0), row: n(r.row, 0), colSpan: n(r.colSpan, 1), rowSpan: n(r.rowSpan, 1) } })
        if (out.length >= 40) break
    }
    return out
}

/**
 * 1.8.0 (2026-12-22, Guillaume: "the monitor doesn't use the full hub width"): WIDER than the page was arranged for (its
 * tiles reach fewer columns than there are), the page is stretched across them all: each tile's edges mapped to the new
 * columns (start × k, end × k, rounded: as GEM Layer's hub rescale), so tiles that touched still touch and none overlaps.
 * Was: the usual 4 columns stayed on the left of a 11-column hub. What's saved stays as arranged (fit runs on display).
 */
function widen(list: Tile[], c: number): Tile[] {
    const used = Math.max(0, ...list.map(t => t.rect.col + t.rect.colSpan))
    if (used <= 0 || used >= c) return list
    const k = c / used
    return list.map(t => {
        const col = Math.round(t.rect.col * k)
        const end = Math.max(col + 1, Math.round((t.rect.col + t.rect.colSpan) * k))
        return { ...t, rect: { ...t.rect, col, colSpan: Math.min(end, c) - col } }
    })
}

/**
 * Saved rects for another width: tiles wider than the columns shrink, those past the edge move to the first free spot.
 * CHANGED (1.2.1, 2026-12-01): narrower than the layout was arranged for (fewer columns than it uses), a tile past the
 * edge first shrinks where it is, when it keeps its usual width (a graph or a list: 2 columns; NEW_COLS); else it
 * moves down. Then each tile stretches right into the free cells beside it, so no row is left half empty (was: the
 * GEM Layer page at 3 columns showed its gauge alone, then the graph, then two lists side by side with a hole).
 */
function fit(list: Tile[], c: number): Tile[] {
    const kept: Tile[] = []
    const snapOf = () => gridSnapshot(kept.map(t => ({ id: t.id, rect: t.rect })))
    const hits = (a: GridRect, b: GridRect) => a.col < b.col + b.colSpan && b.col < a.col + a.colSpan && a.row < b.row + b.rowSpan && b.row < a.row + a.rowSpan
    const narrower = list.some(t => t.rect.col + t.rect.colSpan > c)
    for (const t of [...list].sort((a, b) => a.rect.row - b.rect.row || a.rect.col - b.rect.col)) {
        const colSpan = Math.min(t.rect.colSpan, c)
        let rect = { ...t.rect, colSpan }
        // 1.2.1: past the edge, shrunk in place when it keeps its usual width
        const least = Math.min(colSpan, NEW_COLS[t.kind] ?? 1)
        if (narrower && rect.col + rect.colSpan > c && c - rect.col >= least) rect = { ...rect, colSpan: c - rect.col }
        if (rect.col + rect.colSpan > c || kept.some(k => hits(k.rect, rect))) rect = gridFirstFree(snapOf(), c, colSpan, rect.rowSpan, 0)
        kept.push({ ...t, rect })
    }
    if (!narrower) return widen(kept, c)
    // 1.2.1: each tile, the rightmost first, takes the free columns on its right (on all of its rows)
    for (const t of [...kept].sort((a, b) => b.rect.col - a.rect.col)) {
        while (t.rect.col + t.rect.colSpan < c) {
            const next: GridRect = { col: t.rect.col + t.rect.colSpan, row: t.rect.row, colSpan: 1, rowSpan: t.rect.rowSpan }
            if (kept.some(k => k !== t && hits(k.rect, next))) break
            t.rect = { ...t.rect, colSpan: t.rect.colSpan + 1 }
        }
    }
    return kept
}

const pages = ref<TilePage[]>(cleanPages(props.pages, props.legacyTiles))
const pageId = ref<string>(props.page ?? '')
watch(() => props.pages, p => { if (!grid.active.value && p) pages.value = cleanPages(p, undefined) })
watch(() => props.page, p => { if (p) pageId.value = p })
const current = computed<TilePage>(() => pages.value.find(p => p.id === pageId.value) ?? pages.value[0])
// 1.9.0: the band's layout (GEM Layer's gridBandLayout): its own, else the nearest band's (fitted below)
const shown = computed(() => gridBandLayout(current.value.layouts, cols.value))
const committed = computed<Tile[]>(() => shown.value.items)
/** A page's tiles at this width (its band's, else the nearest). */
const tilesOf = (p: TilePage): Tile[] => gridBandLayout(p.layouts, cols.value).items
const showPages = computed(() => arranging.value || pages.value.length > 1)
/** The name being typed: its own state (a :value binding was reset by each sample's re-render while typing). */
const nameDraft = ref('')
watch(() => current.value.id + '\u0000' + current.value.name, () => { nameDraft.value = current.value.name }, { immediate: true })
// 1.5.0: GEM Layer's useGridArrange: the pace, the motion and the landing place of Edit Layout
const gridEl = ref<HTMLElement | null>(null)
const fitted = computed<Tile[]>(() => fit(committed.value, cols.value))
const grid = useGridArrange({
    el: gridEl,
    items: () => fitted.value,
    columns: () => cols.value,
    cell: () => ({ height: rowH.value, gap: GAP }),
    rows: () => rows.value,
    limits: id => LIMITS[fitted.value.find(t => t.id === id)?.kind ?? 'cpu'],
    enabled: () => arranging.value,
    onCommit: rects => save(fitted.value.map(t => ({ ...t, rect: rects.get(t.id) ?? t.rect }))),
})
/** The tiles as shown (while arranging: where they are for now). */
const placed = computed<Tile[]>(() => fitted.value.map(t => ({ ...t, rect: grid.rect(t.id) ?? t.rect })))
/** The rows that share the height: the saved page's (a row that appears under a dragged tile must not change the cells' size). */
const rows = computed(() => Math.max(1, ...fitted.value.map(t => t.rect.row + t.rect.rowSpan)))
const rowH = computed(() => {
    const fitH = Math.floor((height.value - PAGES_H * textK.value - 2 * PAD - GAP * (rows.value - 1)) / rows.value)
    return Math.max(MIN_H * textK.value, Math.min(MAX_H * textK.value, fitH))
})
const cellW = computed(() => (width.value - 2 * PAD - GAP * (cols.value - 1)) / cols.value)
const gridStyle = computed(() => ({
    gridTemplateColumns: `repeat(${cols.value}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${Math.max(rows.value, grid.rowCount.value)}, ${rowH.value}px)`,
    gap: `${GAP}px`,
}))

function persist(next: TilePage[], page = current.value.id) {
    pages.value = next
    pageId.value = page
    props.onSave?.({
        pages: next.map(p => ({ ...p, layouts: Object.fromEntries(Object.entries(p.layouts).map(([b, list]) =>
            [b, (list ?? []).map(t => ({ id: t.id, kind: t.kind, rect: { ...t.rect } }))])) })),
        page,
    })
}
/** The current page's tiles, changed: saved as the band shown (1.9.0). */
function save(list: Tile[]) {
    const id = current.value.id
    const band = shown.value.band
    persist(pages.value.map(p => p.id === id ? { ...p, layouts: gridBandSave(p.layouts, band, list) } : p))
}

// ── Pages ───────────────────────────────────────────────────────────────────

const pageTitle = (p: TilePage, i: number) => `${p.name || tr('Page {n}', { n: i + 1 })} (${tn('{count} tile', '{count} tiles', tilesOf(p).length)})`
function goPage(id: string) {
    if (id === current.value.id) return
    persist(pages.value, id)
}
function pageKeys(e: KeyboardEvent) {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const i = pages.value.findIndex(p => p.id === current.value.id)
    const next = pages.value[(i + d + pages.value.length) % pages.value.length]
    goPage(next.id)
    requestAnimationFrame(() => (rootEl.value?.querySelector('.gm-page[data-gem-state~="current"]') as HTMLElement | null)?.focus())
}
function addPage() {
    if (pages.value.length >= MAX_PAGES) return
    const used = new Set(pages.value.map(p => p.color))
    const color = PAGE_COLORS.findIndex((_, i) => !used.has(i))
    const p: TilePage = { id: newId(), name: '', color: color < 0 ? pages.value.length % PAGE_COLORS.length : color, layouts: {} }
    persist([...pages.value, p], p.id)
}
function rename(name: string) {
    const id = current.value.id
    persist(pages.value.map(p => p.id === id ? { ...p, name: name.trim().slice(0, 24) } : p))
}
function recolor() {
    const id = current.value.id
    persist(pages.value.map(p => p.id === id ? { ...p, color: (p.color + 1) % PAGE_COLORS.length } : p))
}
async function removePage() {
    if (pages.value.length < 2) return
    const p = current.value
    const n = Object.values(p.layouts).reduce((m, list) => Math.max(m, list?.length ?? 0), 0)
    if (n && !(await ui.confirm(p.name ? tn('Remove the page “{name}” and its {count} tile?', 'Remove the page “{name}” and its {count} tiles?', n, { name: p.name }) : tn('Remove this page and its {count} tile?', 'Remove this page and its {count} tiles?', n), { title: tr('Remove a page'), okLabel: tr('Remove'), danger: true }))) return
    const i = pages.value.findIndex(x => x.id === p.id)
    const next = pages.value.filter(x => x.id !== p.id)
    persist(next, next[Math.max(0, i - 1)].id)
}

// ── What the tiles need (only that is read) ──────────────────────────────────

let release: (() => void) | null = null
watch(() => [...new Set(placed.value.flatMap(t => SETS[t.kind]))].sort().join(','), sets => {
    release?.()
    release = sets ? store.need(sets.split(',') as MonitorSet[]) : null
}, { immediate: true })

// ── Values ──────────────────────────────────────────────────────────────────

const s = computed(() => { void store.st.tick; return store.last.value })
const tick = computed(() => store.st.tick)
const hist = store.hist
const ramPct = () => s.value?.memory?.total ? (s.value.memory.total - s.value.memory.available) * 100 / s.value.memory.total : 0
const gpuPct = () => Math.max(0, ...(s.value?.gpu ?? []).map(g => g.total))

const ft = computed(() => followTree(s.value))
const followName = () => (store.st.follow?.name ?? '').replace(/\.exe$/i, '')
const recClock = computed(() => { void props.recorder?.st.count; return clock(props.recorder?.elapsed() ?? 0) })

function gaugeValue(k: TileKind): number {
    if (k === 'follow') return ft.value?.cpu ?? 0
    if (k === 'cpu') return s.value?.cpu?.total ?? 0
    if (k === 'ram') return ramPct()
    if (k === 'gpu') return gpuPct()
    return s.value?.self?.cpu ?? 0
}
function gaugeText(k: TileKind): string {
    if (k === 'self') return percent(s.value?.self?.cpu ?? 0, 1)
    if (k === 'follow') return store.st.follow ? percent(ft.value?.cpu ?? 0, 1) : '–'
    return pct(gaugeValue(k))
}
function tileSub(k: TileKind): string {
    const x = s.value
    if (k === 'cpu') return store.st.info?.cpuName ?? ''
    if (k === 'ram') return x?.memory ? tr('{used} of {total}', { used: bytes(x.memory.total - x.memory.available), total: bytes(x.memory.total) }) : ''
    if (k === 'gpu') return x?.gpu?.[0] ? `${x.gpu[0].name} · ${bytes(x.gpu[0].dedicated)}` : tr('No GPU reading')
    if (k === 'follow') return !store.st.follow ? tr('Follow a program: ☰, Processes, ◎') : store.st.follow.gone ? tr('{name} ended', { name: store.st.follow.name }) : `${store.st.follow.name} · ${bytes(ft.value?.priv)}`
    return x?.self ? tn('{memory} in {count} process', '{memory} in {count} processes', x.self.count, { memory: bytes(x.self.priv) }) : ''
}
// ── Temperatures (NEW 1.6.0) ────────────────────────────────────────────────

function tempOf(k: TileKind) { return k === 'cpu-temp' ? cpuTempOf(s.value) : gpuTempOf(s.value) }
function tempText(k: TileKind): string {
    const t = tempOf(k)
    return t ? `${Math.round(t.celsius)} °C` : tr('Not reported')
}
function tempSub(k: TileKind): string {
    if (k === 'cpu-temp') return cpuTempOf(s.value)?.name ?? tr('The system reports no CPU temperature')
    const g = gpuTempOf(s.value)
    if (!g) return tr('The graphics driver reports no temperature')
    return [g.name, g.powerW != null ? `${Math.round(g.powerW)} W` : '', g.fanPct != null ? tr('fan {value}', { value: percent(Math.round(g.fanPct)) }) : ''].filter(Boolean).join(' · ')
}
function tempTip(k: TileKind): string {
    if (k === 'cpu-temp') {
        const c = cpuTempOf(s.value)
        if (c) return `${c.name}: ${Math.round(c.celsius)} °C`
        const zones = (s.value?.temps ?? []).filter(t => t.kind === 'zone')
        return tr('The system reports no temperature for the processor here (on many computers it needs administrator rights or the hardware’s own drivers).')
            + (zones.length ? ' ' + tr('Other readings it reports: {list} (☰, Overview).', { list: zones.map(z => `${z.name} ${Math.round(z.celsius)} °C`).join(', ') }) : '')
    }
    return tempSub(k)
}

function gaugeSize(r: GridRect): number {
    const w = r.colSpan * cellW.value + (r.colSpan - 1) * GAP, h = r.rowSpan * rowH.value + (r.rowSpan - 1) * GAP - (r.colSpan > 1 || r.rowSpan > 1 ? 26 : 12) * textK.value
    return Math.max(60 * textK.value, Math.min(w - 12, h))
}
function graph(k: TileKind): [number[], number[] | undefined] {
    switch (k) {
        case 'cpu-graph': return [hist.cpu, hist.kernel]
        case 'ram-graph': return [hist.ram, undefined]
        case 'gpu-graph': return [hist.gpu, undefined]
        case 'disk': return [hist.diskRead, hist.diskWrite]
        case 'self-graph': return [hist.self, undefined]
        case 'self-mem': return [hist.selfMem, undefined]
        case 'follow-graph': return [hist.followCpu, hist.followGpu]
        case 'temp-graph': return [hist.cpuTemp, hist.gpuTemp]
        default: return [hist.netIn, hist.netOut]
    }
}
function graphMax(k: TileKind): number | undefined {
    if (k === 'cpu-graph' || k === 'ram-graph' || k === 'gpu-graph' || k === 'temp-graph') return 100
    // GEM Layer's memory barely moves: headroom, so the line isn't pinned to the top
    if (k === 'self-mem') return Math.max(1, ...hist.selfMem) * 1.25
    return undefined
}
const graphColor = (k: TileKind) => ({
    'cpu-graph': 'var(--my-accent)', 'ram-graph': 'var(--my-memory)', 'gpu-graph': 'var(--my-graphics)', disk: 'var(--my-disks)', net: 'var(--my-network)',
    'self-graph': 'var(--my-accent)', 'self-mem': 'var(--my-memory)', 'follow-graph': 'var(--my-disks)', 'temp-graph': 'var(--my-graphics)',
} as Record<string, string>)[k]
/** How a measured stretch is written. */
const graphFormat = (k: TileKind) => (k === 'disk' || k === 'net') ? rate : k === 'self-mem' ? (v: number) => bytes(v)
    : k === 'temp-graph' ? (v: number) => `${Math.round(v)} °C` : undefined
/** The value in the tile's title; `narrow` (one column): a single figure. */
function graphText(k: TileKind, narrow = false): string {
    const x = s.value
    const io = (a: number, b: number) => narrow ? rate(a + b) : `↓ ${rate(a)}  ↑ ${rate(b)}`
    switch (k) {
        case 'cpu-graph': return pct(x?.cpu?.total)
        case 'ram-graph': return pct(ramPct())
        case 'gpu-graph': return pct(gpuPct())
        case 'disk': return x?.disks ? io(x.disks.reduce((a, d) => a + d.read, 0), x.disks.reduce((a, d) => a + d.write, 0)) : ''
        case 'self-graph': return x?.self ? percent(x.self.cpu, 1) : ''
        case 'self-mem': return x?.self ? bytes(x.self.priv) : ''
        case 'follow-graph': return store.st.follow ? `${followName().slice(0, 14)} ${percent(ft.value?.cpu ?? 0, 1)}` : '–'
        case 'temp-graph': {
            const c = cpuTempOf(x), g = gpuTempOf(x)
            if (narrow) return c ? `${Math.round(c.celsius)} °C` : g ? `${Math.round(g.celsius)} °C` : '–'
            return [c ? `CPU ${Math.round(c.celsius)} °C` : '', g ? `GPU ${Math.round(g.celsius)} °C` : ''].filter(Boolean).join('  ') || '–'
        }
        default: return x?.network ? io(x.network.reduce((a, n) => a + n.received, 0), x.network.reduce((a, n) => a + n.sent, 0)) : ''
    }
}
/** What the graph is about, written faintly behind it along the top. */
function graphInfo(k: TileKind): string {
    const x = s.value, info = store.st.info
    switch (k) {
        case 'cpu-graph': return info ? `${info.cpuName} · ${tn('{count} thread', '{count} threads', info.logicalCores)} · ${tr('kernel {value}', { value: pct(x?.cpu?.kernel) })}` : ''
        case 'ram-graph': return x?.memory ? `${tr('{used} of {total}', { used: bytes(x.memory.total - x.memory.available), total: bytes(x.memory.total) })} · ${tr('commit {value}', { value: bytes(x.memory.committed) })}` : ''
        case 'gpu-graph': return x?.gpu?.length ? x.gpu.map(g => `${g.name} · ${bytes(g.dedicated)}`).join(' / ') : (info?.gpus.join(' / ') ?? '')
        case 'disk': return x?.disks?.length ? x.disks.map(d => `${d.name} ${percent(Math.round(d.active))}`).join(' · ') : ''
        case 'net': return x?.network?.length ? x.network.map(n => n.name).join(' · ') : ''
        case 'self-graph': return x?.self ? `${tn('{count} process', '{count} processes', x.self.count)} · ${tn('{count} thread', '{count} threads', x.self.threads)}` : ''
        case 'self-mem': return x?.self ? tr('working set {value}', { value: bytes(x.self.ws) }) : ''
        case 'follow-graph': {
            const f = store.st.follow
            if (!f) return tr('Follow a program: ☰, Processes, ◎')
            if (f.gone) return tr('{name} ended', { name: f.name })
            const t = ft.value
            return t ? `${f.name} · ${bytes(t.priv)} · ${tr('GPU {value} (dashed)', { value: percent(t.gpu, 0) })}${t.count > 1 ? ` · ${tn('{count} process', '{count} processes', t.count)}` : ''}` : f.name
        }
        case 'temp-graph': {
            const c = cpuTempOf(x), g = gpuTempOf(x)
            return tr('CPU: {cpu} · GPU (dashed): {gpu}', { cpu: c ? c.name : tr('not reported'), gpu: g ? g.name : tr('not reported') })
        }
        default: return ''
    }
}
function coreColumns(r: GridRect): number {
    const n = s.value?.cpu?.cores.length ?? 1
    const perRow = Math.max(1, Math.floor(r.colSpan * cellW.value / (18 * textK.value)))
    return Math.min(n, Math.max(Math.ceil(n / Math.max(1, r.rowSpan * 2)), Math.min(perRow, n)))
}
/** As many rows as the tile has room for. */
const listRows = (rect: GridRect) => Math.max(2, Math.floor((rect.rowSpan * rowH.value + (rect.rowSpan - 1) * GAP - 30 * textK.value) / (16 * textK.value)))
function topProcs(rect: GridRect) {
    return [...(s.value?.processes ?? [])].sort((a, b) => b.cpu - a.cpu).slice(0, listRows(rect))
}
function gemProcs(rect: GridRect) {
    return [...(s.value?.self?.parts ?? [])].sort((a, b) => b.priv - a.priv).slice(0, listRows(rect))
}

// ── Arranging: move, resize, add, remove ────────────────────────────────────

function remove(id: string) { save(committed.value.filter(t => t.id !== id)) }

/**
 * ＋: the kinds; ✓ those on this page, a fainter ✓ (and the page's colour) those placed on another page only.
 * Picking a ✓ one removes it from this page, another adds it here at the first free spot.
 */
async function addTile() {
    if (!addBtn.value) return
    const on = new Set(committed.value.map(t => t.kind))
    const elsewhere = new Map<TileKind, TilePage[]>()
    for (const p of pages.value) {
        if (p.id === current.value.id) continue
        for (const t of tilesOf(p)) if (!on.has(t.kind)) elsewhere.set(t.kind, [...(elsewhere.get(t.kind) ?? []).filter(x => x.id !== p.id), p])
    }
    const pageName = (p: TilePage) => p.name || tr('page {n}', { n: pages.value.indexOf(p) + 1 })
    const items: InlineMenuItem[] = KINDS.map(k => {
        const other = elsewhere.get(k)
        return {
            id: k, label: tr(TITLES[k]),
            check: on.has(k) ? 'on' as const : other ? 'faint' as const : false,
            dot: !on.has(k) && other ? PAGE_COLORS[other[0].color % PAGE_COLORS.length] : undefined,
            title: on.has(k) ? tr('On this page: pick it to remove it') : other ? tr('On {pages}: pick it to add it here too', { pages: other.map(pageName).join(', ') }) : undefined,
        }
    })
    const id = await imenu.open(addBtn.value, items, tr('Tiles on this page'))
    if (!id) return
    const kind = id as TileKind
    if (on.has(kind)) { save(committed.value.filter(t => t.kind !== kind)); return }
    const lim = LIMITS[kind]
    const base = fit(committed.value, cols.value)
    const rect = gridFirstFree(gridSnapshot(base.map(t => ({ id: t.id, rect: t.rect }))), cols.value,
        Math.min(cols.value, Math.max(NEW_COLS[kind] ?? 1, lim.minCols ?? 1)), lim.minRows ?? 1, 0)
    save([...base, { id: newId(), kind, rect }])
}

// CHANGED (1.9.0): the usual Overview for every band
function resetTiles() {
    const id = current.value.id
    persist(pages.value.map(p => p.id === id ? { ...p, layouts: usualOverview() } : p))
}

// 2026-12-03: GEM Layer's observeSize (with the widget's box, at the pace the page can take while it resizes)
observeSize(rootEl, (_s, el) => {
    width.value = (el as HTMLElement).clientWidth || width.value
    height.value = (el as HTMLElement).clientHeight || height.value
})
onBeforeUnmount(() => release?.())
</script>
