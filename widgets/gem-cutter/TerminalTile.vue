<!-- widgets/gem-cutter/TerminalTile.vue -->
<!--
    GEM CUTTER 0.6.0: the Terminal part's tile (terminal.ts). GEM Layer draws the provider's terminal over the box below
    the bar (sdk.parts().mount), never inside GEM Cutter's own components; what shows in the box itself is only for
    when it can't be there yet (choosing a provider, allowing one you installed, none installed).
-->
<template>
    <div class="gcut-term">
        <div class="gcut-term-bar">
            <span class="gcut-dim gcut-term-who">{{ who }}</span>
            <button v-if="t.state.providers.length > 1 && t.state.state === 'ready'" ref="whoBtn" type="button" class="gcut-btn"
                    :title="tr('Use another widget\'s terminal')" @click="choose">{{ tr('Change…') }}</button>
            <span class="gcut-grow" />
            <label class="gcut-check" :title="tr('npm\'s output (Packages: install, add, remove, a library\'s rebuild) also shows in the terminal\'s Tool output tab')">
                <input type="checkbox" :checked="t.state.npmHere" @change="t.setNpmHere(($event.target as HTMLInputElement).checked)"> {{ tr('npm output here too') }}
            </label>
        </div>
        <!-- 0.6.1: while the page is arranged the terminal steps aside (drawn above the page, it covered the tile's
             handles): the box isn't laid out, so GEM Layer hides it -->
        <div v-if="arranging" class="gcut-empty gcut-term-note">{{ tr("The terminal shows again when you're done arranging.") }}</div>
        <div ref="box" class="gcut-term-box" :class="{ away: arranging }">
            <div v-if="t.state.state !== 'ready'" class="gcut-empty gcut-term-note">
                <template v-if="t.state.state === 'loading' || t.state.state === 'idle'">{{ tr('Opening the terminal…') }}</template>
                <template v-else-if="t.state.state === 'none'">{{ tr('No widget you have provides a terminal. GEM Console does: add it from the Widget browser.') }}</template>
                <template v-else-if="t.state.state === 'pick'">
                    <p>{{ tr('Several widgets provide a terminal. Which one should GEM Cutter use?') }}</p>
                    <button v-for="p in t.state.providers" :key="p.type" type="button" class="gcut-btn" @click="usePick(p.type)">
                        {{ p.name }}<span v-if="!p.builtin" class="gcut-dim"> {{ tr('(installed by you)') }}</span>
                    </button>
                </template>
                <template v-else-if="t.state.state === 'ask'">
                    <p>{{ tr("{name} is a widget you installed. GEM Cutter can use its terminal: it would run with GEM Cutter's permissions.", { name: chosenName }) }}</p>
                    <button type="button" class="gcut-btn" @click="retry">{{ tr("Let GEM Cutter use {name}'s terminal…", { name: chosenName }) }}</button>
                </template>
                <template v-else>
                    <p>{{ t.state.note }}</p>
                    <button v-if="t.state.state === 'failed'" type="button" class="gcut-btn" @click="retry">{{ tr('Try again') }}</button>
                </template>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { t as tr } from './words'   // NEW (0.10.0, GEM Layer's V3)
import { computed, inject, onMounted, ref } from 'vue'
import type { WidgetSdk } from 'gem/widgets'
import type { CutterTerminal } from './terminal'
import type { Project } from './project'

// The tile's props, as every part's (the terminal itself is terminal.ts's, kept with the project)
defineProps<{ project: Project; arranging?: boolean }>()

const sdk = inject<WidgetSdk>('widgetSdk')!
const t = inject<CutterTerminal>('gcutTerminal')!
const box = ref<HTMLElement | null>(null)
const whoBtn = ref<HTMLElement | null>(null)

const chosen = computed(() => t.state.providers.find(p => p.type === t.state.provider) ?? null)
const chosenName = computed(() => chosen.value?.name ?? t.state.provider)
const who = computed(() => t.state.state === 'ready' && chosen.value ? tr("{name}'s terminal, as GEM Cutter", { name: chosen.value.name }) : tr('Terminal'))

onMounted(() => { if (box.value) void t.show(box.value) })
function retry() { if (box.value) void t.show(box.value) }
function usePick(type: string) { if (box.value) void t.pick(type, box.value) }
async function choose() {
    if (!whoBtn.value || !box.value) return
    const id = await sdk.ui?.().menu(whoBtn.value, t.state.providers.map(p => ({ id: p.type, label: p.name, title: p.builtin ? tr('Comes with GEM Layer') : tr('A widget you installed') })), { preferred: t.state.provider, label: tr('Terminals') })
    if (id && id !== t.state.provider) void t.pick(id, box.value)
}
</script>
