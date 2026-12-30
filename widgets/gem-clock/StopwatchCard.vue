<script setup lang="ts">
// 0.18.0 (2026-12-02): a card in GEM Layer's operations tray, outside any skin: GEM Layer's colours (were written)
import { computed, inject, onBeforeUnmount, ref } from 'vue'
import type { WidgetSdk } from 'gem/widgets'
import { clockRuntime } from './runtime'
import { durationText } from './time'
import { clockWords } from './words'
const sdk = inject<WidgetSdk>('widgetSdk')
const { t, tc } = clockWords(sdk)   // NEW (0.20.0)
const state = computed(() => runtime?.stopwatch.status === 'running' ? tc('stopwatch', 'Running') : runtime?.stopwatch.status === 'paused' ? tc('stopwatch', 'Paused') : tc('stopwatch', 'Ready'))
const runtime = sdk ? clockRuntime(sdk) : null
const viewStamp = ref(Date.now())
const tick = setInterval(() => { viewStamp.value = Date.now() }, 10)
onBeforeUnmount(() => clearInterval(tick))
const elapsed = computed(() => durationText(runtime?.stopwatchElapsed(viewStamp.value) ?? 0, 2))
</script>
<template><div class="job-card"><b>{{ elapsed }}</b><span>{{ t('Stopwatch · {state}', { state }) }}</span><button v-if="runtime?.stopwatch.status === 'running'" type="button" @click="runtime?.lapStopwatch()">{{ t('Lap') }}</button><button v-if="runtime?.stopwatch.status === 'running'" type="button" @click="runtime?.pauseStopwatch()">{{ t('Pause') }}</button><button v-else type="button" @click="runtime?.startStopwatch()">{{ t('Resume') }}</button></div></template>
<style scoped>.job-card{display:flex;align-items:center;gap:7px;font:11px/1.2 system-ui}.job-card b{font:700 16px/1 ui-monospace,monospace;font-variant-numeric:tabular-nums}.job-card span{opacity:.6;margin-right:auto}.job-card button{padding:3px 7px;border:1px solid var(--border);border-radius:4px;color:inherit;background:transparent;cursor:pointer}</style>
