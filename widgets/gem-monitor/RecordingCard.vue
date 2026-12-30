<!-- widgets/monitor/RecordingCard.vue -->
<!--
    The recording's card in the operations tray (entry.ts jobs.recording), shown while it runs (or waits to be saved)
    and no GEM Monitor of this instance is on screen. The host frames it (title, Open, Stop: Stop ends the recording,
    what was recorded is kept). It reads the same recorder (live.ts) through this instance's SDK.
-->
<template>
    <div class="gm-card-rec">
        <template v-if="state === 'recording'">
            <span class="gm-rec-dot"></span>
            <span class="gm-card-rec-text">{{ recText[0] }}<b>{{ time }}</b>{{ recText[1] }}<span class="gm-card-rec-dim"> · {{ tn('{count} sample', '{count} samples', count) }}{{ markers ? ` · ${tn('{count} marker', '{count} markers', markers)}` : '' }}</span></span>
            <button type="button" class="gm-card-rec-btn" v-gem-tooltip="t('Put a marker here (it shows on the report’s graphs)')" @click="rec?.mark()">⚑ {{ t('Mark') }}</button>
        </template>
        <span v-else-if="state === 'done'" class="gm-card-rec-text">{{ doneText[0] }}<b>{{ time }}</b>{{ doneText[1] }}</span>
        <span v-else class="gm-card-rec-text gm-card-rec-dim">{{ t('Nothing is recording.') }}</span>
    </div>
</template>

<script setup lang="ts">
import './monitor.css'
import { computed, inject } from 'vue'
import type { WidgetSdk } from 'gem/widgets'
import { peekLive } from './live'
import { clock } from './store'
import { t, tn, around } from './words'   // NEW (1.11.0)

const sdk = inject<WidgetSdk>('widgetSdk')
const live = sdk ? peekLive(sdk) : null
const rec = live?.rec ?? null
const time = computed(() => { void rec?.st.count; void rec?.st.state; return clock(rec?.elapsed() ?? 0) })
const limit = computed(() => clock(rec?.st.limitMs ?? 0))
const state = computed(() => rec?.st.state ?? 'idle')
const count = computed(() => rec?.st.count ?? 0)
const markers = computed(() => rec?.st.markers ?? 0)
// NEW (1.11.0): the sentence around the bold time (one text: French word order differs)
const recText = computed(() => around(t('Recording {time} of {limit}', { limit: limit.value }), 'time'))
const doneText = computed(() => around(t('Recorded {time}: open GEM Monitor to save the report.'), 'time'))
</script>
