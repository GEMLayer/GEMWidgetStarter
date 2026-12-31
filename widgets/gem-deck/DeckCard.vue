<!--
    NEW (1.9.0, 2026-12-24; Guillaume: "the job card show visualisations whenever minimized"): GEM Deck's part of its
    window's card in the operations tray while the window is folded (entry.ts contexts.window.card; GEM Layer draws the
    title, Show and Close above it, 72 px high at most). The music live (Visualizer.vue, its look as chosen), and
    previous / play-pause / next with the track's title. The same deck: its SDK is the copy's (its queue's cells, its
    music element: as PlayerCard.vue).
-->
<script setup lang="ts">
import { ref, computed, inject, onMounted, onBeforeUnmount } from 'vue'
import { setDeckWords, t as tr } from './words'   // NEW (1.14.1, GEM Layer's V3)
import type { WidgetSdk } from 'gem/widgets'
import type { Track } from './usePlayerState'
import Visualizer from './Visualizer.vue'

const sdk = inject<WidgetSdk>('widgetSdk')
setDeckWords(sdk)   // NEW (1.14.1): this card can show with no GEM Deck open (its own SDK)
if (!sdk?.audio || !sdk.lifecycle) throw new Error('[gem-deck] window card: widgetSdk is not available')

const life = sdk.lifecycle()
const audio = sdk.audio()
const queue = life.persistRef<Track[]>('queue', [])
const currentIndex = life.cell<number>('currentIndex', -1)
const sel = { category: 'music' as const, key: 'gem-deck' }
const music = audio.acquireElement({ category: 'music', key: 'primary', suspendPolicy: 'continue' })

const playing = ref(!music.paused)
const time = ref(music.currentTime || 0)
const duration = ref(Number.isFinite(music.duration) ? music.duration : 0)
const title = computed(() => queue.value[currentIndex.value]?.name || tr('Nothing playing'))

function sync() {
  playing.value = !music.paused
  time.value = music.currentTime || 0
  duration.value = Number.isFinite(music.duration) ? music.duration : 0
}

async function toggle() {
  if (music.paused) { try { await music.play() } catch { /* the element says why */ } }
  else music.pause()
}

function move(step: 'next' | 'prev') {
  void audio.playlists[step](sel, music).then((idx: number) => {
    const item = idx >= 0 ? audio.playlists.get(sel)?.items[idx] : null
    const real = item ? queue.value.findIndex(t => t.id === item.id) : -1
    if (real >= 0) currentIndex.value = real
  })
}

const EVENTS = ['play', 'pause', 'timeupdate', 'loadedmetadata', 'ended'] as const
onMounted(() => { for (const ev of EVENTS) music.addEventListener(ev, sync); sync() })
onBeforeUnmount(() => { for (const ev of EVENTS) music.removeEventListener(ev, sync) })
</script>

<template>
  <div class="dc">
    <Visualizer class="dc-viz" :playing="playing" :title="title" :pos="time" :len="duration" />
    <div class="dc-row">
      <button class="dc-btn" type="button" :aria-label="tr('Previous track')" v-gem-tooltip="tr('Previous')" @click="move('prev')">⏮</button>
      <button class="dc-btn" type="button" :aria-label="playing ? tr('Pause') : tr('Play')" v-gem-tooltip="playing ? tr('Pause') : tr('Play')" @click="toggle">{{ playing ? '⏸' : '▶' }}</button>
      <button class="dc-btn" type="button" :aria-label="tr('Next track')" v-gem-tooltip="tr('Next')" @click="move('next')">⏭</button>
      <span class="dc-title" v-gem-tooltip="title">{{ title }}</span>
    </div>
  </div>
</template>

<style scoped>
.dc { display: flex; flex-direction: column; gap: 4px; min-width: 0; --deck-viz-h: 34px; }
.dc-viz { border-radius: 3px; }
.dc-row { display: flex; align-items: center; gap: 4px; min-width: 0; }
.dc-btn {
  flex: none; width: 26px; height: 22px; padding: 0;
  border: 1px solid var(--border); border-radius: var(--radius-sm, 4px);
  background: var(--surface-1); color: var(--fg); font: inherit; font-size: 12px; cursor: pointer;
}
.dc-btn:hover, .dc-btn:focus-visible { background: var(--surface-2); border-color: var(--accent); }
.dc-title { flex: 1 1 auto; min-width: 0; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .9; }
</style>
