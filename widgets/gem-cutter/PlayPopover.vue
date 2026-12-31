<!-- widgets/gem-cutter/PlayPopover.vue -->
<!--
    GEM CUTTER 0.1d: the toolbar's playground (a popover under GEM Cutter's ⚒ button: sdk.ui().openPopover). A line or
    two: Enter runs it (Shift+Enter: a new line); a single expression is printed. A Vue file (it starts with "<")
    opens in a 📌 window of its own; a script runs out of sight (Widget.vue). ⤢ Full playground (0.1.5): the whole
    playground in a GEM Cutter window (Playground.vue, as the IDE's part). Everything comes as props: a popover is drawn
    by GEM Layer, outside GEM Cutter's box.
-->
<template>
    <div class="gcut-pop gcut-play">
        <textarea ref="input" v-model="code" class="gcut-pop-in" rows="2" spellcheck="false"
                  placeholder="1 + 1   ·   console.log(sdk.platform?.())   ·   <template>…" @keydown="onKey" />
        <div class="gcut-pop-bar">
            <button type="button" class="gcut-run" data-gem-skin="run" :disabled="s.building" @click="onRun()">{{ s.building ? '…' : '▶ ' + t('Run') }}</button>
            <button type="button" class="gcut-btn" :title="t('What it shows, in a window of its own')" :disabled="!s.build" @click="onWindow()">📌 {{ t('Result') }}</button>
            <button type="button" class="gcut-btn" :title="t('The whole playground in a window: the editor, its examples, the result and the console')" @click="onExpand()">⤢ {{ t('Full playground') }}</button>
            <span class="gcut-grow" />
            <span class="gcut-dim">{{ play.store.caps.length ? t('Allowed: {caps}', { caps: play.store.caps.join(', ') }) : '' }}</span>
            <button type="button" class="gcut-ib" :title="t('Clear')" @click="s.logs = []">⌫</button>
        </div>
        <div ref="box" class="gcut-list gcut-out gcut-pop-out">
            <div v-for="(p, i) in s.errors" :key="'e' + i" class="gcut-log error">✘ {{ t('line {line}', { line: p.line }) }}: {{ p.text }}</div>
            <div v-if="!s.logs.length && !s.errors.length" class="gcut-empty">{{ t('Enter runs it. More room: GEM Cutter in the sidebar, or its Playground part in a hub.') }}</div>
            <div v-for="(l, i) in s.logs" :key="i" class="gcut-log" :class="l.level">{{ l.text }}</div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { t } from './words'   // NEW (0.10.0, GEM Layer's V3)
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { Playground } from './playground'

const props = defineProps<{ play: Playground; onRun: () => void; onWindow: () => void; onExpand: () => void }>()
const s = props.play.project.state
const code = computed({ get: () => props.play.code(), set: v => props.play.setCode(v) })
const input = ref<HTMLTextAreaElement | null>(null)
onMounted(async () => {
    await props.play.ensure()
    input.value?.focus()
})
function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); props.onRun() }
}
const box = ref<HTMLElement | null>(null)
watch(() => s.logs.length + s.errors.length, async () => {
    await nextTick()
    if (box.value) box.value.scrollTop = box.value.scrollHeight
})
</script>
