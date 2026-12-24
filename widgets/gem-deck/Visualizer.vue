<script setup lang="ts">
// widgets/gem-deck/Visualizer.vue
//
// NEW (1.7.0, 2026-12-24; GEM Shell's docs/design/design-2026-12-24-visualizations.md): BARS, the music as GEM Shell
// reads it (sdk.mediaVisual: 64 bands, only this widget's own music). 32 bars with falling caps, in the theme's
// colours (a skin restyles them: data-gem-skin="visualizer", its --deck-viz-bar / --deck-viz-cap / --deck-viz-bg).
// Drawn only while the music plays (and a moment after, as the bars settle); the reading is closed when it goes.
// NEW (1.8.0): a click changes the look: these bars ('classic'), or one of GEM Layer's visualizations drawn by GEM
// Shell's renderer (sdk.mediaVisualization: bars, scope, rings, tunnel, cover-glow), kept per copy (instanceData).
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { WidgetSdk, MediaVisual, MediaVisualization } from 'gexplorer/widgets'

const props = defineProps<{ playing: boolean; title?: string; pos?: number; len?: number }>()

const LOOKS = [
    { id: 'classic', name: 'Bars (GEM Deck)' },
    { id: 'bars', name: 'Bars' }, { id: 'scope', name: 'Scope' }, { id: 'rings', name: 'Rings' },
    { id: 'tunnel', name: 'Tunnel' }, { id: 'cover-glow', name: 'Cover glow' },
] as const
const look = ref<string>('classic')
const lookName = computed(() => LOOKS.find(l => l.id === look.value)?.name ?? look.value)
let drawing: MediaVisualization | null = null

const sdk = inject<WidgetSdk>('widgetSdk')
const box = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)

const BARS = 32
const levels = new Float32Array(BARS)
const caps = new Float32Array(BARS)
const capHold = new Float32Array(BARS)

let visual: MediaVisual | null = null
let raf = 0
let quietSince = 0
let colours = { bar: '', cap: '', bg: '' }

/** The colours as the canvas takes them (rgb): resolved through a probe, so a theme's var() or color-mix() works. */
const probe = ref<HTMLElement | null>(null)
function resolved(css: string): string {
    const p = probe.value
    if (!p) return ''
    p.style.color = ''
    p.style.color = css
    return getComputedStyle(p).color
}
function readColours() {
    colours = {
        bar: resolved('var(--deck-viz-bar, var(--accent))'),
        cap: resolved('var(--deck-viz-cap, var(--fg))'),
        bg: resolved('var(--deck-viz-bg, transparent)'),
    }
}

function size(): { w: number; h: number; c: CanvasRenderingContext2D } | null {
    const el = canvas.value
    if (!el) return null
    const dpr = window.devicePixelRatio || 1
    const w = Math.max(1, Math.round(el.clientWidth * dpr)), h = Math.max(1, Math.round(el.clientHeight * dpr))
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h }
    const c = el.getContext('2d')
    return c ? { w, h, c } : null
}

function frame(now: number) {
    raf = 0
    const s = size()
    if (!s || !visual) return
    const r = visual.read()
    // 64 bands into 32 bars (the louder of each pair), risen at once, fallen gently
    for (let i = 0; i < BARS; i++) {
        const v = r.playing ? Math.max(r.bands[i * 2], r.bands[i * 2 + 1]) : 0
        levels[i] = v > levels[i] ? v : levels[i] * 0.86
        if (levels[i] >= caps[i]) { caps[i] = levels[i]; capHold[i] = now }
        else if (now - capHold[i] > 400) caps[i] = Math.max(levels[i], caps[i] - 0.012)
    }
    const { w, h, c } = s
    c.clearRect(0, 0, w, h)
    if (colours.bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(colours.bg)) { c.fillStyle = colours.bg; c.fillRect(0, 0, w, h) }
    const gap = Math.max(1, Math.round(w / BARS * 0.22))
    const bw = (w - gap * (BARS - 1)) / BARS
    const capH = Math.max(2, Math.round(h * 0.04))
    c.fillStyle = colours.bar
    for (let i = 0; i < BARS; i++) {
        const bh = Math.round(levels[i] * (h - capH - 2))
        if (bh > 0) c.fillRect(i * (bw + gap), h - bh, bw, bh)
    }
    c.fillStyle = colours.cap
    for (let i = 0; i < BARS; i++) {
        if (caps[i] <= 0.01) continue
        c.fillRect(i * (bw + gap), h - Math.round(caps[i] * (h - capH - 2)) - capH - 1, bw, capH)
    }
    // Keep drawing while it plays, and a second after (the bars and caps settle), then stop
    const settled = !r.playing && levels.every(x => x < 0.01) && caps.every(x => x < 0.01)
    if (r.playing) quietSince = 0
    else if (!quietSince) quietSince = now
    if (!settled || now - quietSince < 1000) raf = requestAnimationFrame(frame)
}

function start() {
    if (look.value !== 'classic') return startGem()
    if (!sdk?.mediaVisual) return
    visual ??= sdk.mediaVisual()
    readColours()
    if (!raf) raf = requestAnimationFrame(frame)
}

/** One of GEM Layer's: GEM Shell draws it on our canvas (its own loop, its own pause when nothing plays). */
function startGem() {
    if (drawing || !sdk?.mediaVisualization || !canvas.value) return
    const v = sdk.mediaVisualization(canvas.value, look.value)
    if ('error' in v) { console.warn('[gem-deck] visualization:', v.error); return }
    drawing = v
    drawing.setTrack({ title: props.title ?? '', pos: props.pos ?? 0, len: props.len ?? 0 })
}

function stopAll() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    visual?.close()
    visual = null
    drawing?.stop()
    drawing = null
    const c = canvas.value?.getContext('2d')
    if (c && canvas.value) c.clearRect(0, 0, canvas.value.width, canvas.value.height)
    levels.fill(0); caps.fill(0)
}

const data = sdk?.instanceData?.()
async function nextLook() {
    const i = LOOKS.findIndex(l => l.id === look.value)
    look.value = LOOKS[(i + 1) % LOOKS.length].id
    stopAll()
    start()
    try { await data?.write('visualizer', { look: look.value }) } catch { /* kept for this run only */ }
}

watch(() => [props.title, props.pos, props.len], () => drawing?.setTrack({ title: props.title ?? '', pos: props.pos ?? 0, len: props.len ?? 0 }))

onMounted(async () => {
    try {
        const saved = await data?.read<{ look?: string }>('visualizer')
        if (saved?.look && LOOKS.some(l => l.id === saved.look)) look.value = saved.look
    } catch { /* the classic bars */ }
    if (props.playing || look.value !== 'classic') start()
})
watch(() => props.playing, on => { if (on) start() })
onBeforeUnmount(stopAll)
</script>

<template>
  <!-- The bars: a skin styles the strip (its height, background) and the bars' colours (custom properties) -->
  <div ref="box" class="deck-viz" :class="{ gem: look !== 'classic' }" data-gem-skin="visualizer" role="button" tabindex="0"
       :aria-label="`Visualization: ${lookName}. Click for the next one`" v-gem-tooltip="{ content: lookName, detail: 'Click for the next visualization' }"
       @click="nextLook" @keydown.enter.prevent="nextLook" @keydown.space.prevent="nextLook">
    <canvas ref="canvas" class="deck-viz-canvas"></canvas>
    <span ref="probe" class="deck-viz-probe"></span>
  </div>
</template>

<style scoped>
.deck-viz { position: relative; height: calc(var(--gem-px, 1px) * 56); flex: none; cursor: pointer; }
.deck-viz.gem { height: calc(var(--gem-px, 1px) * 120); }   /* GEM's need room to breathe */
.deck-viz:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.deck-viz-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.deck-viz-probe { position: absolute; width: 0; height: 0; overflow: hidden; }
</style>
