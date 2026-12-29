<script setup lang="ts">
// widgets/viewport-test/Widget.vue: what sdk.ui() says about this copy's window, beside what `window` says (the window
// the user acts in). Try it on each screen, popped out (⧉) and pushed to the other screen, and at another scale.
import { inject, onBeforeUnmount, ref, watch } from 'vue'
import type { WidgetSdk, WidgetViewport } from 'gem/widgets'

const sdk = inject<WidgetSdk>('widgetSdk')
const ui = sdk?.ui?.()

// The live one (reactive), and how many times it changed
const vp = ui?.useViewport?.() ?? null
const changes = ref(0)
if (vp) watch(() => [vp.width, vp.height, vp.scale], () => { changes.value++ })

// A snapshot, taken on a click
const snap = ref<WidgetViewport | null>(ui?.viewport?.() ?? null)
function takeSnap() { snap.value = ui?.viewport?.() ?? null }

// matchMedia in this copy's own window, kept up to date
const wide = ref<boolean | null>(null)
const mq = ui?.matchMedia?.('(min-width: 1200px)') ?? null
const onMq = () => { wide.value = mq ? mq.matches : null }
onMq()
mq?.addEventListener('change', onMq)
onBeforeUnmount(() => mq?.removeEventListener('change', onMq))

// What `window` answers (the window the user acts in), read on the same click
const acting = ref({ width: window.innerWidth, height: window.innerHeight, scale: window.devicePixelRatio })
function readActing() { acting.value = { width: window.innerWidth, height: window.innerHeight, scale: window.devicePixelRatio } }

function refresh() { takeSnap(); readActing() }
const canPop = !!ui?.popOut
function popOut() { void ui?.popOut?.({ width: 360, height: 260, title: 'Viewport Test' }) }
const fmt = (v: { width: number; height: number; scale: number } | null) =>
  v ? `${Math.round(v.width)} × ${Math.round(v.height)} @ ${v.scale}` : 'absent'
</script>

<template>
  <section class="vt">
    <div class="row"><span class="k">useViewport</span><span class="v">{{ fmt(vp) }}</span></div>
    <div class="row"><span class="k">changes</span><span class="v">{{ changes }}</span></div>
    <div class="row"><span class="k">viewport()</span><span class="v">{{ fmt(snap) }}</span></div>
    <div class="row"><span class="k">≥ 1200 px</span><span class="v">{{ wide === null ? 'absent' : wide ? 'yes' : 'no' }}</span></div>
    <div class="row"><span class="k">window.*</span><span class="v">{{ fmt(acting) }}</span></div>
    <div class="btns">
      <button type="button" class="gem-btn gem-btn-sm" @click="refresh">Read again</button>
      <button v-if="canPop" type="button" class="gem-btn gem-btn-sm" @click="popOut">⧉</button>
    </div>
  </section>
</template>

<style scoped>
.vt { display: flex; flex-direction: column; gap: 4px; height: 100%; padding: 10px; box-sizing: border-box; font-size: 13px; overflow: auto; }
.row { display: flex; justify-content: space-between; gap: 12px; }
.k { opacity: 0.7; }
.v { font-variant-numeric: tabular-nums; }
.btns { display: flex; gap: 6px; margin-top: auto; }
</style>
