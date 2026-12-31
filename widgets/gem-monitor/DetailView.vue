<!-- widgets/monitor/DetailView.vue -->
<!--
    The detail view: Overview (CPU with its cores, memory, GPU, disks, network), Processes (with the Processes
    permission), and GEM Layer's own use. Shown in the toolbar's popover (📌 pins it as a window), in its pinned window,
    and as the panel of the grid and the sidebar. Each tab needs only its own sets (store.need): the backend reads
    what is on screen, nothing else.
    For benchmarking: a program in Processes can be followed (◎, or right-click): its own tab then shows it with the
    programs it started; any graph can be measured (drag across it: min, average, max, 95th percentile); ⏺ records
    a run for a set time (markers ⚑ while it records), saved as an HTML report or CSV (recorder.ts, report.ts).
-->
<template>
    <div class="gm-detail" :class="['m-' + mode, { narrow }]" ref="rootEl" data-gem-skin="panel">
        <div class="gm-bar" data-gem-skin="bar">
            <!-- 1.0.3: GEM Layer's tab strip -->
            <gem-tab-strip class="gm-tabs" :items="tabItems" :active-id="tab" variant="header" overflow="scroll"
                           activation="auto" :label="t('Details')" @activate="(id: string) => tab = id as TabId" />
            <span class="gm-spacer"></span>
            <button v-if="recorder && recorder.st.state !== 'recording'" ref="recBtn" type="button" class="gm-ib gm-rec-btn" data-gem-skin="icon-button.record"
                    v-gem-tooltip="t('Record a run (a report with graphs, saved where you choose)')" :aria-label="t('Record')" @click="chooseRecord">⏺</button>
            <button ref="moreBtn" type="button" class="gm-ib" data-gem-skin="icon-button" v-gem-tooltip="t('Refresh rate')" :aria-label="t('Refresh rate')" @click="chooseInterval">⏱ {{ intervalLabel }}</button>
            <button v-if="mode === 'popover'" type="button" class="gm-ib" data-gem-skin="icon-button" v-gem-tooltip="t('Pin: keep it open in a window')" :aria-label="t('Pin')" @click="emit('pin')">📌</button>
            <!-- where ☰ is on the tiles: the two swap in place -->
            <button v-if="onBack" type="button" class="gm-ib gm-corner" data-gem-skin="icon-button" v-gem-tooltip="t('Back to the tiles')" :aria-label="t('Back to the tiles')" @click="onBack()">▦</button>
        </div>

        <!-- the recording: its clock, ⚑ and ■ while it runs; saving once it's done -->
        <div v-if="recorder && recorder.st.state === 'recording'" class="gm-rec" role="status" data-gem-skin="rec-bar" data-gem-state="recording">
            <span class="gm-rec-dot"></span>
            <span>{{ recText[0] }}<b>{{ recClock }}</b>{{ recText[1] }} <span class="gm-dim">· {{ tn('{count} sample', '{count} samples', recorder.st.count) }}{{ recorder.st.markers ? ` · ${tn('{count} marker', '{count} markers', recorder.st.markers)}` : '' }}</span></span>
            <span class="gm-spacer"></span>
            <button type="button" class="gm-ib" data-gem-skin="icon-button" v-gem-tooltip="t('Put a marker here (it shows on the report’s graphs)')" @click="recorder.mark()">⚑ {{ t('Mark') }}</button>
            <button type="button" class="gm-ib gm-rec-stop" data-gem-skin="icon-button.stop" v-gem-tooltip="t('Stop recording')" @click="recorder.stop()">■ {{ t('Stop') }}</button>
        </div>
        <div v-else-if="recorder && recorder.st.state === 'done'" class="gm-rec" role="status" data-gem-skin="rec-bar" data-gem-state="done">
            <span>{{ doneText[0] }}<b>{{ recClock }}</b>{{ doneText[1] }} <span class="gm-dim">· {{ tn('{count} sample', '{count} samples', recorder.st.count) }}</span></span>
            <span class="gm-spacer"></span>
            <button type="button" class="gm-ib" data-gem-skin="icon-button" :disabled="recorder.st.saving" v-gem-tooltip="t('A web page with the graphs and the figures')" @click="recorder.save('html')">💾 {{ t('Report…') }}</button>
            <button type="button" class="gm-ib" data-gem-skin="icon-button" :disabled="recorder.st.saving" v-gem-tooltip="t('The raw figures, for a spreadsheet')" @click="recorder.save('csv')">CSV…</button>
            <button type="button" class="gm-ib" data-gem-skin="icon-button" v-gem-tooltip="t('Forget this recording')" @click="discardRec">{{ t('Discard') }}</button>
        </div>

        <div v-if="store.st.state !== 'ready'" class="gm-empty">
            <p v-if="store.st.state === 'no-api'">{{ t('This version of GEM Layer can’t read the computer’s resources yet.') }}</p>
            <p v-else-if="store.st.state === 'unavailable'">{{ store.st.reason || t('Not available on this system yet.') }}</p>
            <template v-else-if="store.st.state === 'declined'">
                <p>{{ t('GEM Monitor needs your permission to see this computer’s resources.') }}</p>
                <button type="button" class="gm-btn" @click="store.retry()">{{ t('Allow…') }}</button>
            </template>
            <span v-else class="gm-dim">{{ t('Reading…') }}</span>
        </div>

        <!-- ── Overview ── -->
        <Pages v-else-if="tab === 'overview'" :key="'overview'" class="gm-overview" :tick="tick" :label="t('Overview pages')" :keep="`${mode}:overview`">
            <!-- CHANGED (1.10.0): the gauge cards (CPU, memory, every GPU) in one row that fills the width (wraps when narrower) -->
            <div class="gm-prow">
            <section class="gm-card gm-cpu" data-gem-skin="card">
                <Gauge :value="s?.cpu?.total ?? 0" :label="t('CPU')" :size="gaugeSize" />
                <div class="gm-card-side">
                    <div class="gm-title" v-gem-tooltip="info?.cpuName">{{ info?.cpuName || t('Processor') }}</div>
                    <KvPaged :rows="cpuRows" :tick="tick" />
                    <Spark :values="hist.cpu" :values2="hist.kernel" :tick="tick" :max="100" selectable :step-ms="interval.value" />
                    <CoreStrip :cores="s?.cpu?.cores ?? []" :columns="coreColumns" />
                </div>
            </section>

            <section class="gm-card" data-gem-skin="card">
                <Gauge :value="ramPct" :label="t('Memory')" :text="pct(ramPct)" :size="gaugeSize" />
                <div class="gm-card-side">
                    <div class="gm-title">{{ t('{used} of {total} in use', { used: bytes(ramUsed), total: bytes(s?.memory?.total) }) }}</div>
                    <KvPaged :rows="memRows" :tick="tick" />
                    <Spark :values="hist.ram" :tick="tick" :max="100" color="var(--my-memory)" selectable :step-ms="interval.value" />
                </div>
            </section>

            <section v-for="g in s?.gpu ?? []" :key="g.name" class="gm-card" data-gem-skin="card">
                <Gauge :value="g.total" :label="t('GPU')" :size="gaugeSize" />
                <div class="gm-card-side">
                    <div class="gm-title">{{ g.name }}</div>
                    <KvPaged :rows="gpuRows(g)" :tick="tick" />
                    <Spark :values="hist.gpu" :tick="tick" :max="100" color="var(--my-graphics)" selectable :step-ms="interval.value" />
                </div>
            </section>
            </div>

            <!-- CHANGED (1.10.0): disks and network side by side when there's room (each at least 420 px), else stacked -->
            <div class="gm-prow gm-prow-io">
            <section class="gm-card gm-wide" data-gem-skin="card">
                <div class="gm-title">{{ t('Disks') }} <span class="gm-dim">{{ t('read {read} · write {write}', { read: rate(sumRead), write: rate(sumWrite) }) }}</span></div>
                <Spark :values="hist.diskRead" :values2="hist.diskWrite" :tick="tick" color="var(--my-disks)" selectable :format="rate" :step-ms="interval.value" />
                <RowPaged :items="s?.disks ?? []" :key-of="(d: any) => d.name" :tick="tick" :label="t('Disks')">
                    <template #default="{ item: d }">
                        <div class="gm-row">
                            <span class="gm-row-name" v-gem-tooltip="d.name">{{ d.name }}</span>
                            <span class="gm-bar-mini"><span :style="{ width: `${d.active}%` }"></span></span>
                            <span class="gm-num">{{ pct(d.active) }}</span>
                            <span class="gm-num">↓ {{ rate(d.read) }}</span>
                            <span class="gm-num">↑ {{ rate(d.write) }}</span>
                        </div>
                    </template>
                </RowPaged>
            </section>

            <section class="gm-card gm-wide" data-gem-skin="card">
                <div class="gm-title">{{ t('Network') }} <span class="gm-dim">{{ t('in {in} · out {out}', { in: rate(sumIn), out: rate(sumOut) }) }}</span></div>
                <Spark :values="hist.netIn" :values2="hist.netOut" :tick="tick" color="var(--my-network)" selectable :format="rate" :step-ms="interval.value" />
                <RowPaged :items="s?.network ?? []" :key-of="(n: any) => n.id" :tick="tick" :label="t('Network adapters')">
                    <template #default="{ item: n }">
                        <div class="gm-row gm-row-net">
                            <span class="gm-row-name" v-gem-tooltip="n.name">{{ n.name }}</span>
                            <span class="gm-num">↓ {{ rate(n.received) }}</span>
                            <span class="gm-num">↑ {{ rate(n.sent) }}</span>
                            <span class="gm-num gm-dim">{{ n.linkBits ? bits(n.linkBits) : '' }}</span>
                        </div>
                    </template>
                </RowPaged>
            </section>
            </div>
        </Pages>

        <!-- ── Processes ── -->
        <div v-else-if="tab === 'processes'" ref="procBody" class="gm-body gm-procs" @wheel="procWheel">
            <template v-if="store.st.processesDenied">
                <div class="gm-empty">
                    <p>{{ t('Listing the programs that run needs the Processes permission.') }}</p>
                    <button type="button" class="gm-btn" @click="store.retry(true)">{{ t('Allow…') }}</button>
                </div>
            </template>
            <template v-else>
                <div class="gm-filter">
                    <input v-model="filter" type="search" class="gm-input" :placeholder="t('Filter by name')" :aria-label="t('Filter by name')" />
                    <button type="button" class="gm-ib gm-freeze" data-gem-skin="icon-button.freeze" :aria-pressed="frozen"
                            v-gem-tooltip="frozen ? t('The rows keep their place (their figures still change). Click: sort them again') : t('Keep the rows in place (they also stay put while the mouse is over the list)')"
                            @click="toggleFreeze">{{ frozen ? `❄ ${t('Frozen')}` : '❄' }}</button>
                    <span class="gm-dim">{{ t('{shown} of {total}', { shown: shownProcs.length, total: s?.processes?.length ?? 0 }) }}</span>
                </div>
                <table class="gm-table gm-fit">
                    <colgroup><col v-for="c in COLUMNS" :key="c.id" :style="c.w ? { width: c.w + 'px' } : undefined" /></colgroup>
                    <thead>
                        <tr>
                            <th data-gem-skin="table-head" v-for="c in COLUMNS" :key="c.id" :class="c.num ? 'num' : ''" :data-gem-state="sortBy === c.id ? 'sorted' : undefined" @click="sortOn(c.id)">
                                {{ t(c.label) }}<span v-if="sortBy === c.id">{{ sortDesc ? ' ▾' : ' ▴' }}</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody @pointerenter="hoverFreeze(true)" @pointerleave="hoverFreeze(false)">
                        <tr v-for="p in pagedProcs" :key="p.pid" data-gem-skin="row" :data-gem-state="store.st.follow?.pid === p.pid ? 'followed' : undefined" @contextmenu.prevent="rowMenu($event, p)">
                            <td class="name" v-gem-tooltip="{ content: p.name, detail: t('pid {pid} · right-click to follow it', { pid: p.pid }) }">
                                <button type="button" class="gm-follow-btn" data-gem-skin="icon-button.follow" :aria-pressed="store.st.follow?.pid === p.pid"
                                        v-gem-tooltip="store.st.follow?.pid === p.pid ? t('Stop following') : t('Follow {name} (with the programs it starts)', { name: p.name })"
                                        :aria-label="store.st.follow?.pid === p.pid ? t('Stop following') : t('Follow {name}', { name: p.name })" @click="toggleFollow(p)">◎</button>{{ p.name }}
                            </td>
                            <td v-if="!narrow" class="num">{{ p.pid }}</td>
                            <td class="num" :class="heat(p.cpu)">{{ num(p.cpu, 1) }}</td>
                            <td class="num">{{ bytes(p.priv) }}</td>
                            <td class="num">{{ rate(p.read + p.write) }}</td>
                            <td class="num" v-gem-tooltip="runtimesTip(p)">{{ p.gpu ? num(p.gpu, 1) : '' }}</td>
                            <!-- NEW (1.7.0): the most telling graphics / compute API it loaded; all of them in the tooltip -->
                            <td v-if="!narrow" class="gm-api" v-gem-tooltip="runtimesTip(p)">{{ p.runtimes?.[0] ?? '' }}</td>
                            <td v-if="!narrow" class="num">{{ p.threads }}</td>
                        </tr>
                    </tbody>
                </table>
                <span class="gm-spacer"></span>
                <Pager :page="procPage" :count="procPages" :label="t('Pages of programs')" @go="p => procPage = p" />
            </template>
        </div>

        <!-- ── The program followed (and the ones it started) ── -->
        <Pages v-else-if="tab === 'follow' && store.st.follow" :key="'follow'" class="gm-self gm-followed" :tick="tick" :keep="`${mode}:follow`">
            <div v-if="store.st.follow.gone" class="gm-banner" data-gem-skin="banner">
                <span>{{ endedText[0] }}<b>{{ store.st.follow.name }}</b>{{ endedText[1] }}</span>
                <button type="button" class="gm-ib" data-gem-skin="icon-button" @click="followAgain">{{ t('Follow the next {name}', { name: store.st.follow.name }) }}</button>
                <button type="button" class="gm-ib" data-gem-skin="icon-button" @click="store.follow(null)">{{ t('Stop following') }}</button>
            </div>
            <div v-else-if="store.st.processesDenied" class="gm-banner" data-gem-skin="banner">
                <span>{{ t('Following a program needs the Processes permission.') }}</span>
                <button type="button" class="gm-btn" @click="store.retry(true)">{{ t('Allow…') }}</button>
            </div>
            <section class="gm-card" data-gem-skin="card">
                <Gauge :value="ft?.cpu ?? 0" :label="gaugeName" :text="percent(ft?.cpu ?? 0, 1)" :size="gaugeSize" />
                <div class="gm-card-side">
                    <div class="gm-title" v-gem-tooltip="`pid ${store.st.follow.pid}`">{{ store.st.follow.name }} <span class="gm-dim">pid {{ store.st.follow.pid }}{{ ft && ft.count > 1 ? ` · ${tn('{count} process', '{count} processes', ft.count)}` : '' }}</span></div>
                    <KvPaged :rows="followRows" :tick="tick" />
                </div>
            </section>
            <section class="gm-card gm-wide gm-free" data-gem-skin="card">
                <div class="gm-title">{{ t('CPU') }} <span class="gm-dim">{{ t('and GPU (dashed)') }}</span></div>
                <Spark :values="hist.followCpu" :values2="hist.followGpu" :tick="tick" color="var(--my-disks)" color2="var(--my-graphics)" selectable :step-ms="interval.value" />
                <div class="gm-title">{{ t('Memory') }}</div>
                <Spark :values="hist.followMem" :tick="tick" color="var(--my-memory)" selectable :format="fmtBytes" :step-ms="interval.value" />
                <div class="gm-title" v-gem-tooltip="t(IO_TITLE)">{{ t('I/O') }}</div>
                <Spark :values="hist.followIo" :tick="tick" color="var(--my-disks)" selectable :format="rate" :step-ms="interval.value" />
            </section>
            <table v-if="(ft?.parts.length ?? 0) > 1" class="gm-table gm-fit">
                <colgroup><col /><col style="width: 50px" /><col style="width: 64px" /><col style="width: 50px" /><col v-if="!narrow" style="width: 50px" /></colgroup>
                <thead><tr><th data-gem-skin="table-head">{{ t('Part') }}</th><th data-gem-skin="table-head" class="num">{{ t('CPU %') }}</th><th data-gem-skin="table-head" class="num">{{ t('Memory') }}</th><th data-gem-skin="table-head" class="num">{{ t('GPU %') }}</th><th data-gem-skin="table-head" v-if="!narrow" class="num">pid</th></tr></thead>
                <tbody>
                    <tr v-for="p in ft?.parts ?? []" :key="p.pid" data-gem-skin="row">
                        <td class="name" v-gem-tooltip="{ content: p.name, detail: `pid ${p.pid}` }">{{ p.name }}</td>
                        <td class="num">{{ num(p.cpu, 1) }}</td>
                        <td class="num">{{ bytes(p.priv) }}</td>
                        <td class="num">{{ p.gpu ? num(p.gpu, 1) : '' }}</td>
                        <td v-if="!narrow" class="num">{{ p.pid }}</td>
                    </tr>
                </tbody>
            </table>
            <p class="gm-foot gm-dim">{{ t('Drag across a graph to measure a stretch. ⏺ records a run with this program in it.') }}</p>
        </Pages>

        <!-- ── GEM Layer's own use ── -->
        <Pages v-else :key="'self'" class="gm-self" :tick="tick" :keep="`${mode}:self`">
            <section class="gm-card" data-gem-skin="card">
                <Gauge :value="s?.self?.cpu ?? 0" label="GEM Layer" :text="percent(s?.self?.cpu ?? 0, 1)" :size="gaugeSize" />
                <div class="gm-card-side">
                    <div class="gm-title">{{ tn('{memory} of memory, in {count} process', '{memory} of memory, in {count} processes', s?.self?.count ?? 0, { memory: bytes(s?.self?.priv) }) }}</div>
                    <KvPaged :rows="selfRows" :tick="tick" />
                    <Spark :values="hist.self" :tick="tick" color="var(--my-accent)" selectable :step-ms="interval.value" />
                </div>
            </section>
            <table class="gm-table gm-fit">
                <colgroup><col /><col style="width: 46px" /><col style="width: 62px" /><col style="width: 66px" /><col style="width: 66px" /><col v-if="!narrow" style="width: 50px" /></colgroup>
                <thead><tr><th data-gem-skin="table-head">{{ t('Part') }}</th><th data-gem-skin="table-head" class="num">{{ t('CPU %') }}</th><th data-gem-skin="table-head" class="num">{{ t('Memory') }}</th><th data-gem-skin="table-head" class="num" v-gem-tooltip="t(IO_TITLE)">{{ t('Read') }}</th><th data-gem-skin="table-head" class="num" v-gem-tooltip="t(IO_TITLE)">{{ t('Write') }}</th><th data-gem-skin="table-head" v-if="!narrow" class="num">pid</th></tr></thead>
                <tbody>
                    <tr v-for="p in s?.self?.parts ?? []" :key="p.pid" data-gem-skin="row">
                        <td class="name" v-gem-tooltip="{ content: p.name, detail: `pid ${p.pid}` }">{{ p.name }}</td>
                        <td class="num">{{ num(p.cpu, 1) }}</td>
                        <td class="num">{{ bytes(p.priv) }}</td>
                        <td class="num">{{ rate(p.read) }}</td>
                        <td class="num">{{ rate(p.write) }}</td>
                        <td v-if="!narrow" class="num">{{ p.pid }}</td>
                    </tr>
                </tbody>
            </table>
            <p class="gm-foot gm-dim">{{ t('GEM Layer itself and the processes it started (its web view runs in processes of its own). I/O counts every read and write, files and also the pipes between those processes: not only the disk.') }}</p>
        </Pages>

        <InlineMenu :menu="imenu" />
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, inject, onBeforeUnmount } from 'vue'
import { observeSize } from 'gem/widgets'
import type { WidgetSdk, MonitorSet, MonitorProcess, TabItem } from 'gem/widgets'
import Gauge from './Gauge.vue'
import Spark from './Spark.vue'
import CoreStrip from './CoreStrip.vue'
import { pct, bytes, rate, bits, clock, followTree, type Store } from './store'
import { DURATIONS, type Recorder } from './recorder'
import InlineMenu from './InlineMenu.vue'
import Pages from './Pages.vue'
import KvPaged, { type KvRow } from './KvPaged.vue'
import RowPaged from './RowPaged.vue'
import Pager from './Pager.vue'
import { useInlineMenu, type InlineMenuItem } from './inlineMenu'
import { t, t as tr, tn, words, num, percent, time, around } from './words'   // NEW (1.11.1, GEM Layer's V3)
import { keep } from './keep'

const props = defineProps<{
    store: Store
    mode: 'popover' | 'window' | 'panel'
    /** The refresh rate (ms: read live, the instance's view) and its setter. */
    interval: { readonly value: number }
    onInterval?: (ms: number) => void
    /** NEW (1.1.0): "Keep the graphs running" (read live, this copy's view) and its setter; absent: not offered. */
    background?: { readonly value: boolean }
    onBackground?: (on: boolean) => void
    /** In a hub, over the tiles: back to them. */
    onBack?: () => void
    /** This copy's recorder (⏺). */
    recorder?: Recorder
}>()
const emit = defineEmits<{ (e: 'pin'): void }>()

const sdk = inject<WidgetSdk>('widgetSdk')!
const ui = sdk.ui!()
const store = props.store
const hist = store.hist
const rootEl = ref<HTMLElement | null>(null)
const moreBtn = ref<HTMLElement | null>(null)
const recBtn = ref<HTMLElement | null>(null)
/** Its menus, drawn inside its own box: the shell's ui.menu needs a fresh press in the widget, which a toolbar popover
 *  left open a while no longer counts as (GEM Layer's popover rule). */
const imenu = useInlineMenu(() => rootEl.value)
const width = ref(600)

type TabId = 'overview' | 'processes' | 'follow' | 'self'
const TABS = computed<Array<{ id: TabId; label: string; title?: string }>>(() => [
    // (the note was a line under the cards: it took a page of its own once the cards filled theirs)
    // CHANGED (1.6.0): temperatures now show where the system or the GPU's driver reports them
    { id: 'overview', label: t('Overview'), title: t('Temperatures show where the system or the graphics driver reports them (a processor’s often isn’t without administrator rights). Frame rates aren’t shown') },
    { id: 'processes', label: t('Processes') },
    ...(store.st.follow ? [{ id: 'follow' as const, label: `◎ ${store.st.follow.name.replace(/\.exe$/i, '')}`, title: t('Following {name}', { name: store.st.follow.name }) }] : []),
    { id: 'self', label: 'GEM Layer' },
])
const tabItems = computed<TabItem[]>(() => TABS.value.map(t => ({ id: t.id, title: t.label, tip: t.title })))
// CHANGED (1.6.0): the tab, the processes' sort, filter, freeze and page are kept across a tab switch (keep.ts)
const tab = keep<TabId>(sdk, `${props.mode}:tab`, store.st.follow ? 'follow' : 'overview')
if (tab.value === 'follow' && !store.st.follow) tab.value = 'overview'
watch(() => store.st.follow?.pid, pid => { if (!pid && tab.value === 'follow') tab.value = 'processes' })

const s = computed(() => { void store.st.tick; return store.last.value })
const tick = computed(() => store.st.tick)
const info = computed(() => store.st.info)
const narrow = computed(() => width.value < 520)
/** The gauges fit the page (a short panel: smaller gauges; the bars and the pager counted). */
const gaugeSize = computed(() => {
    const room = height.value - 33 - (props.recorder && props.recorder.st.state !== 'idle' ? 29 : 0) - 16 - 22 - 20
    return Math.max(64, Math.min(narrow.value ? 92 : 108, room))
})
const height = ref(600)
// CHANGED (1.11.1): kept in English, translated where shown (t(IO_TITLE))
const IO_TITLE = words('Every read and write: files, and also the pipes between programs (Task Manager’s I/O columns), not only the disk')

// ── The figures (KvPaged: in parts when a card would be taller than its page) ──

const cpuRows = computed<KvRow[]>(() => [
    { k: t('Kernel'), v: pct(s.value?.cpu?.kernel) },
    { k: t('Cores'), v: String(info.value?.logicalCores ?? s.value?.cpu?.cores.length ?? '–') },
    // 1.6.0: the system's temperatures (the CPU's own first; a thermal zone says so in its name)
    ...[...(s.value?.temps ?? [])].sort((a, b) => (a.kind === 'cpu' ? 0 : 1) - (b.kind === 'cpu' ? 0 : 1))
        .map(t => ({ k: t.name, v: `${Math.round(t.celsius)} °C`,
            title: t.kind === 'cpu' ? tr('Reported by the system for the processor') : tr('A thermal zone the system reports: what it measures isn’t said (often the motherboard, sometimes a fixed value)') })),
])
const memRows = computed<KvRow[]>(() => {
    const m = s.value?.memory
    return [
        { k: t('Available'), v: bytes(m?.available) },
        { k: t('Commit'), v: pair(m?.committed, m?.commitLimit), title: t('Committed of the commit limit (memory and page file)') },
        { k: t('Cached'), v: bytes(m?.cached) },
        { k: t('Paged pool'), v: bytes(m?.pagedPool) },
        { k: t('Non-paged'), v: bytes(m?.nonPagedPool) },
        { k: t('Processes'), v: m?.processes != null ? num(m.processes) : '–' },
        { k: t('Threads'), v: m?.threads != null ? num(m.threads) : '–' },
        { k: t('Handles'), v: m?.handles != null ? num(m.handles) : '–' },
    ]
})
// CHANGED (2026-12-20, 1.5.1): the GPU's sensors, when its driver reports them (sensors absent: none shown)
type GpuSensors = { tempC: number | null; powerW: number | null; powerLimitW: number | null; clockMHz: number | null; memClockMHz: number | null; fanPct: number | null; memBusy: number | null }
function gpuRows(g: { engines: Record<string, number>; dedicated: number; shared: number; sensors?: GpuSensors | null }): KvRow[] {
    const s = g.sensors
    const rows: KvRow[] = [
        ...Object.entries(g.engines).map(([k, v]) => ({ k: engineName(k), v: pct(v) })),
        { k: t('Dedicated memory'), v: bytes(g.dedicated) },
        { k: t('Shared memory'), v: bytes(g.shared) },
    ]
    if (s) {
        if (s.tempC != null) rows.push({ k: t('Temperature'), v: `${Math.round(s.tempC)} °C` })
        if (s.powerW != null) rows.push({ k: t('Power'), v: s.powerLimitW != null ? t('{now} W of {limit} W', { now: num(s.powerW, 0), limit: num(s.powerLimitW, 0) }) : `${num(s.powerW, 0)} W`, title: s.powerLimitW != null ? t('What it draws now, and the most it may draw') : undefined })
        if (s.clockMHz != null) rows.push({ k: t('Clock'), v: `${num(s.clockMHz)} MHz` })
        if (s.memClockMHz != null) rows.push({ k: t('Memory clock'), v: `${num(s.memClockMHz)} MHz` })
        if (s.memBusy != null) rows.push({ k: t('Memory activity'), v: pct(s.memBusy), title: t('How much of the time its memory was being read or written') })
        if (s.fanPct != null) rows.push({ k: t('Fan'), v: pct(s.fanPct), title: t('Of its top speed') })
    }
    return rows
}
const followRows = computed<KvRow[]>(() => {
    const f = ft.value   // CHANGED (1.11.1): f (t is the words' function)
    return [
        { k: t('CPU'), v: t('{value} · {core} of a core', { value: percent(f?.cpu ?? 0, 1), core: oneCore.value }), title: t('Its share of the whole computer, then of one core') },
        { k: t('Memory'), v: bytes(f?.priv) },
        { k: t('Working set'), v: bytes(f?.ws) },
        { k: t('GPU'), v: f ? `${percent(f.gpu, 1)} · ${bytes(f.gpuMem)}` : '–' },
        // NEW (1.7.0): the graphics / compute APIs it and the programs it started loaded
        { k: t('Graphics APIs'), v: f?.runtimes?.length ? f.runtimes.join(', ') : '–', title: t(RUNTIMES_NOTE) },
        { k: t('I/O'), v: `↓ ${rate(f?.read)} ↑ ${rate(f?.write)}`, title: t(IO_TITLE) },
        { k: t('Threads · handles'), v: `${f?.threads ?? '–'} · ${f?.handles ?? '–'}` },
        { k: t('Following since'), v: followSince.value },
    ]
})
const selfRows = computed<KvRow[]>(() => {
    const x = s.value?.self
    return [
        { k: t('Working set'), v: bytes(x?.ws) },
        { k: t('Threads · handles'), v: `${x?.threads ?? '–'} · ${x?.handles ?? '–'}` },
        { k: t('I/O read'), v: rate(x?.read), title: t(IO_TITLE) },
        { k: t('I/O write'), v: rate(x?.write), title: t(IO_TITLE) },
    ]
})
const coreColumns = computed(() => {
    const n = s.value?.cpu?.cores.length ?? 0
    return n <= 8 ? n || 1 : n <= 16 ? 8 : n <= 32 ? 16 : 16
})
const ramUsed = computed(() => s.value?.memory ? s.value.memory.total - s.value.memory.available : 0)
const ramPct = computed(() => s.value?.memory?.total ? ramUsed.value * 100 / s.value.memory.total : 0)
const sumRead = computed(() => (s.value?.disks ?? []).reduce((a, d) => a + d.read, 0))
const sumWrite = computed(() => (s.value?.disks ?? []).reduce((a, d) => a + d.write, 0))
const sumIn = computed(() => (s.value?.network ?? []).reduce((a, n) => a + n.received, 0))
const sumOut = computed(() => (s.value?.network ?? []).reduce((a, n) => a + n.sent, 0))

/** "22.4 / 37.3 GB" */
function pair(a?: number, b?: number): string {
    const B = bytes(b)
    const unit = B.split(' ')[1] ?? ''
    const A = bytes(a)
    return A.endsWith(` ${unit}`) ? `${A.split(' ')[0]} / ${B}` : `${A} / ${B}`
}

function engineName(k: string): string {
    const m: Record<string, string> = { '3D': '3D', Copy: t('Copy'), VideoDecode: t('Video decode'), VideoEncode: t('Video encode'), Compute: t('Compute') }
    return m[k] ?? k.replace(/([a-z])([A-Z])/g, '$1 $2')
}

// ── What this tab needs (only that is read) ──────────────────────────────────

const SETS: Record<TabId, MonitorSet[]> = {
    overview: ['cpu', 'memory', 'gpu', 'disks', 'network', 'temps'],
    processes: ['processes', 'gpu'],
    // the program itself comes with the watch's pid (store.follow); its GPU needs the gpu set
    follow: ['gpu'],
    self: ['self'],
}
let release: (() => void) | null = null
watch(tab, t => { release?.(); release = store.need(SETS[t]) }, { immediate: true })
onBeforeUnmount(() => { release?.(); release = null })

// ── Processes ───────────────────────────────────────────────────────────────

const ALL_COLUMNS: Array<{ id: ColId; label: string; num: boolean; w?: number; wide?: true }> = [
    // CHANGED (1.11.1): labels kept in English, translated where shown (t(c.label))
    { id: 'name', label: words('Name'), num: false },
    { id: 'pid', label: 'pid', num: true, w: 54, wide: true },
    { id: 'cpu', label: words('CPU %'), num: true, w: 62 },
    { id: 'priv', label: words('Memory'), num: true, w: 66 },
    { id: 'io', label: words('I/O'), num: true, w: 74 },
    { id: 'gpu', label: words('GPU %'), num: true, w: 52 },
    { id: 'api', label: 'API', num: false, w: 62, wide: true },
    { id: 'threads', label: words('Threads'), num: true, w: 58, wide: true },
]
/** Narrow: pid and threads give their room to the names (a name too long: … and the tooltip). */
const COLUMNS = computed(() => ALL_COLUMNS.filter(c => !c.wide || !narrow.value))
type ColId = 'name' | 'pid' | 'cpu' | 'priv' | 'io' | 'gpu' | 'api' | 'threads'
const sortBy = keep<ColId>(sdk, `${props.mode}:sortBy`, 'cpu')
const sortDesc = keep(sdk, `${props.mode}:sortDesc`, true)
const filter = keep(sdk, `${props.mode}:filter`, '')
function sortOn(id: ColId) {
    if (sortBy.value === id) sortDesc.value = !sortDesc.value
    else { sortBy.value = id; sortDesc.value = id !== 'name' }
}
const keyOf = (p: MonitorProcess, c: ColId): number | string =>
    c === 'name' ? p.name.toLowerCase() : c === 'io' ? p.read + p.write : c === 'api' ? apiRank(p) : (p as any)[c] as number

// ── Graphics APIs (NEW 1.7.0) ───────────────────────────────────────────────
const RUNTIME_ORDER = ['CUDA', 'HIP', 'OpenCL', 'Vulkan', 'D3D12', 'OpenGL', 'D3D11', 'D3D10', 'D3D9']
const RUNTIMES_NOTE = words('The graphics and compute libraries it loaded, the most telling first. Loaded doesn’t mean used: almost every program with a window loads D3D11. Read for programs using the GPU’s memory')
/** Sorting: the most telling API first (none: last). */
function apiRank(p: MonitorProcess): number {
    const i = p.runtimes?.length ? RUNTIME_ORDER.indexOf(p.runtimes[0]) : -1
    return i < 0 ? -1 : RUNTIME_ORDER.length - i
}
function runtimesTip(p: MonitorProcess): string {
    return p.runtimes?.length ? t('Graphics APIs loaded: {list} (loaded, not necessarily used)', { list: p.runtimes.join(', ') }) : ''
}
const shownProcs = computed(() => {
    const q = filter.value.trim().toLowerCase()
    const list = (s.value?.processes ?? []).filter(p => !q || p.name.toLowerCase().includes(q))
    const c = sortBy.value, d = sortDesc.value ? -1 : 1
    const sorted = [...list].sort((a, b) => { const x = keyOf(a, c), y = keyOf(b, c); return x < y ? -d : x > y ? d : a.pid - b.pid })
    if (!frozen.value && !hovering.value) { order = sorted.map(p => p.pid); return sorted }
    // frozen: the rows keep the order they had; new programs come at the end, ended ones leave
    const at = new Map(order.map((pid, i) => [pid, i]))
    const kept = sorted.filter(p => at.has(p.pid)).sort((a, b) => at.get(a.pid)! - at.get(b.pid)!)
    const added = sorted.filter(p => !at.has(p.pid))
    return [...kept, ...added]
})

// ── Rows that stay put: ❄ (until clicked again), and while the mouse is over the list (to click the right one) ──

const frozen = keep(sdk, `${props.mode}:frozen`, false)
const hovering = ref(false)
let order: number[] = []
function toggleFreeze() { frozen.value = !frozen.value }
function hoverFreeze(on: boolean) { hovering.value = on }

// Pages of programs instead of a scrollbar: as many rows as the panel holds (measured), ‹ › / the wheel to turn them
const procBody = ref<HTMLElement | null>(null)
const procPage = keep(sdk, `${props.mode}:procPage`, 0)
const perPage = ref(20)
const procPages = computed(() => Math.max(1, Math.ceil(shownProcs.value.length / perPage.value)))
const pagedProcs = computed(() => {
    const p = Math.min(procPage.value, procPages.value - 1)
    return shownProcs.value.slice(p * perPage.value, (p + 1) * perPage.value)
})
watch([filter, sortBy, sortDesc], () => { procPage.value = 0 })
function measureProcs() {
    const b = procBody.value
    if (!b) return
    const head = b.querySelector('.gm-filter') as HTMLElement | null
    const th = b.querySelector('thead') as HTMLElement | null
    const row = b.querySelector('tbody tr') as HTMLElement | null
    const cs = getComputedStyle(b)
    const room = b.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
        - (head?.offsetHeight ?? 28) - (th?.offsetHeight ?? 22) - 26 /* the pager */ - 16 /* gaps */
    const rh = row?.offsetHeight || 21
    const n = Math.max(3, Math.floor(room / rh))
    if (n !== perPage.value) perPage.value = n
}
// 2026-12-03: GEM Layer's observeSize (with the widget's box)
observeSize(procBody, () => measureProcs())
let procWheelAt = 0
function procWheel(e: WheelEvent) {
    if (procPages.value < 2 || Math.abs(e.deltaY) < 4) return
    e.preventDefault()
    const now = Date.now()
    if (now - procWheelAt < 250) return
    procWheelAt = now
    procPage.value = Math.max(0, Math.min(procPages.value - 1, procPage.value + (e.deltaY > 0 ? 1 : -1)))
}
// a row's height can change once the readings fill it
watch(() => store.st.tick, () => { if (tab.value === 'processes') measureProcs() })
const heat = (v: number) => v >= 50 ? 'hot' : v >= 15 ? 'warm' : ''
const fmtBytes = (v: number) => bytes(v)

// ── Following a program ─────────────────────────────────────────────────────

function toggleFollow(p: MonitorProcess) {
    if (store.st.follow?.pid === p.pid) { store.follow(null); return }
    store.follow(p.pid, p.name)
    tab.value = 'follow'
}
async function rowMenu(e: MouseEvent, p: MonitorProcess) {
    const anchor = e.currentTarget as HTMLElement
    const on = store.st.follow?.pid === p.pid
    const id = await imenu.open(anchor, [
        { id: 'follow', label: on ? t('Stop following') : t('Follow {name}', { name: p.name }), title: t('Its own tab: it and the programs it starts') },
        { id: 'filter', label: t('Show only {name}', { name: p.name }) },
    ], p.name)
    if (id === 'follow') toggleFollow(p)
    else if (id === 'filter') filter.value = p.name
}
const ft = computed(() => followTree(s.value))
const gaugeName = computed(() => (store.st.follow?.name ?? '').replace(/\.exe$/i, '').slice(0, 12))
const oneCore = computed(() => percent(Math.round((ft.value?.cpu ?? 0) * (info.value?.logicalCores ?? 1))))
const followSince = computed(() => store.st.follow ? time(store.st.follow.since) : '')
/** It ended: the next program of that name (a game restarted), if one runs. */
function followAgain() {
    const f = store.st.follow
    const next = (s.value?.processes ?? []).filter(p => p.name === f?.name && p.pid !== f?.pid).sort((a, b) => b.cpu - a.cpu)[0]
    if (next) store.follow(next.pid, next.name)
    else void ui.snack({ id: 'gem-monitor', text: t('No {name} runs right now: Processes lists what does.', { name: f?.name }), dedupe: 'replace', timeoutMs: 4000 })
}

// ── Recording ───────────────────────────────────────────────────────────────

const recClock = computed(() => { void props.recorder?.st.count; void props.recorder?.st.state; return clock(props.recorder?.elapsed() ?? 0) })
const recLimit = computed(() => clock(props.recorder?.st.limitMs ?? 0))
// NEW (1.11.1): the sentences around a bold word (one text each: French word order differs)
const recText = computed(() => around(t('Recording {time} of {limit}', { limit: recLimit.value }), 'time'))
const doneText = computed(() => around(t('Recorded {time}', {}), 'time'))
const endedText = computed(() => around(t('{name} ended.', {}), 'name'))
async function chooseRecord() {
    const r = props.recorder
    if (!r || !recBtn.value) return
    if (r.st.state === 'done' && !(await ui.confirm(t('Start a new recording? The one you made and didn’t save is forgotten.'), { title: t('Record again'), okLabel: t('Record') }))) return
    const id = await imenu.open(recBtn.value, DURATIONS.map(d => ({ id: String(d.ms), label: t('For {duration}', { duration: t(d.label) }) })), t('Record a run'))
    if (!id) return
    r.discard()
    r.start(Number(id))
}
async function discardRec() {
    if (await ui.confirm(t('Forget this recording?'), { title: t('Discard'), okLabel: t('Discard'), danger: true })) props.recorder?.discard()
}

// ── The refresh rate ────────────────────────────────────────────────────────

const INTERVALS = [500, 1000, 2000, 5000]
const intervalLabel = computed(() => t('{s} s', { s: num(props.interval.value / 1000) }))
async function chooseInterval() {
    if (!moreBtn.value) return
    const items: InlineMenuItem[] = INTERVALS.map(ms => ({ id: String(ms), check: ms === props.interval.value ? 'on' as const : false, label: ms === 1000 ? t('Every second') : t('Every {s} s', { s: num(ms / 1000) }) }))
    // 1.1.0 (#8): the graphs go on while this copy isn't on screen (a hub not shown): full when it's back
    if (props.onBackground) items.push({ separator: true }, {
        id: 'bg', check: props.background?.value ? 'on' : false, label: t('Keep the graphs running in the background'),
        title: t('While GEM Monitor isn’t on screen (its hub not shown), it goes on reading what the graphs draw, so they’re full when you come back. It costs a little: a reading at each refresh.'),
    })
    const id = await imenu.open(moreBtn.value, items, t('Refresh rate'))
    if (id === 'bg') props.onBackground?.(!props.background?.value)
    else if (id) props.onInterval?.(Number(id))
}

observeSize(rootEl, (_s, el) => { width.value = (el as HTMLElement).clientWidth; height.value = (el as HTMLElement).clientHeight })
</script>
