<!-- widgets/gem-cutter/Playground.vue -->
<!--
    GEM CUTTER 0.1d: the playground (playground.ts) in the sidebar (size "side": a column) and as a part of the IDE
    (size "full": the editor beside the result and the console). One Vue file or a script; ▶ Run (F5, or Ctrl+S
    while typing in it) builds it and shows it in the Result box (a script shows nothing there: it runs, the console
    says what it printed). Tries ▾: examples and the last 20 tries. Allowed ▾: the permissions it declares.
    Open as a project… (in the IDE): a real project from this try (New project's empty widget, in a folder).
-->
<template>
    <div class="gcut-play" :class="size">
        <div class="gcut-play-bar">
            <button type="button" class="gcut-run" data-gem-skin="run" :disabled="s.building" :title="t('Run it (F5)')" @click="play.run()">{{ s.building ? '…' : '▶ ' + t('Run') }}</button>
            <button ref="triesBtn" type="button" class="gcut-btn" :title="t('Examples and your last tries')" @click="triesMenu">{{ t('Tries') }} ▾</button>
            <button ref="capsBtn" type="button" class="gcut-btn" :title="t('What it may use: {caps}', { caps: play.store.caps.join(', ') || t('nothing yet') })" @click="capsMenu">{{ t('Allowed') }} ▾</button>
            <span class="gcut-grow" />
            <button type="button" class="gcut-ib" :title="t('Clear the console')" @click="s.logs = []">⌫</button>
            <button v-if="size === 'side' && expand" type="button" class="gcut-ib" :title="t('The whole playground in a window')" @click="expand?.()">⤢</button>
            <button v-if="size === 'full' && asProject" type="button" class="gcut-btn" :title="t('A real project from this try, in a folder you pick')" @click="asProject?.()">{{ t('Open as a project…') }}</button>
        </div>
        <div class="gcut-play-main">
            <div class="gcut-play-code"><CodeEditor :project="play.project" single /></div>
            <div class="gcut-play-side">
                <div class="gcut-play-result"><PreviewPart :project="play.project" /></div>
                <div ref="box" class="gcut-list gcut-out gcut-play-out">
                    <button v-for="(p, i) in s.errors" :key="'e' + i" type="button" class="gcut-prob err" data-gem-skin="row" @click="go(p)">
                        <span class="gcut-pi">✘</span><span class="gcut-pt">{{ p.text }}</span><span class="gcut-pw">{{ t('line {line}', { line: p.line }) }}</span>
                    </button>
                    <div v-if="!s.logs.length && !s.errors.length" class="gcut-empty">{{ around(t('What it prints shows here. A single expression is printed: try {code}.'), 'code')[0] }}<code>1 + 1</code>{{ around(t('What it prints shows here. A single expression is printed: try {code}.'), 'code')[1] }}</div>
                    <div v-for="(l, i) in s.logs" :key="i" class="gcut-log" :class="l.level">{{ l.text }}</div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { around, t } from './words'   // NEW (0.10.0, GEM Layer's V3)
import { inject, nextTick, onMounted, ref, watch } from 'vue'
import type { WidgetSdk, DevProblem } from 'gem/widgets'
import CodeEditor from './CodeEditor.vue'
import PreviewPart from './PreviewPart.vue'
import { PLAY_CAPS, SNIPPETS, type Playground } from './playground'
import type { Project } from './project'

// project: given by the IDE's grid to every part (this one uses the playground's own project)
// close: given by GEM Layer when it is the content of a window (sdk.ui().openWindow)
const props = withDefaults(defineProps<{ play?: Playground; size?: 'side' | 'full'; project?: Project; close?: () => void }>(), { size: 'full' })
// Open as a project… (the IDE: Widget.vue provides it)
const asProject = inject<(() => void) | null>('gfPlayAsProject', null)
// ⤢ (0.1.5, the sidebar): the full playground in a window (Widget.vue provides it)
const expand = inject<(() => void) | null>('gfPlayExpand', null)
const sdk = inject<WidgetSdk>('widgetSdk')!
const play = props.play ?? inject<Playground>('gfPlay')!
const s = play.project.state
onMounted(() => void play.ensure())

const triesBtn = ref<HTMLElement | null>(null)
async function triesMenu() {
    if (!triesBtn.value) return
    const first = (c: string) => c.trim().split('\n')[0].slice(0, 60) + (c.includes('\n') ? ' …' : '')
    const items = [
        ...SNIPPETS.map(x => ({ id: `ex:${x.id}`, label: t('Example: {name}', { name: t(x.label) }) })),
        ...play.store.history.map((h, i) => ({ id: `h:${i}`, label: first(h), title: h.slice(0, 200) })),
    ]
    const id = await sdk.ui?.().menu(triesBtn.value, items, { label: t('Tries') })
    if (!id) return
    const text = id.startsWith('ex:') ? SNIPPETS.find(x => `ex:${x.id}` === id)?.code : play.store.history[Number(id.slice(2))]
    if (text !== undefined) play.setCode(text)
}

const capsBtn = ref<HTMLElement | null>(null)
async function capsMenu() {
    if (!capsBtn.value) return
    const id = await sdk.ui?.().menu(capsBtn.value, PLAY_CAPS.map(c => ({
        id: c, label: `${play.store.caps.includes(c) ? '✓' : '  '} ${c}`, title: t('Declared on the next run; GEM Layer asks you at its first use'),
    })), { label: t('Allowed') })
    if (id) play.toggleCap(id)
}

function go(p: DevProblem) {
    if (p.file === 'Snippet.vue') play.project.open('Snippet.vue', { line: p.line, column: p.column })
}

const box = ref<HTMLElement | null>(null)
watch(() => s.logs.length, async () => {
    await nextTick()
    if (box.value) box.value.scrollTop = box.value.scrollHeight
})
</script>
