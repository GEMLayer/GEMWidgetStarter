<!-- widgets/corkboard/dialogs/BoardDialog.vue: a new board, or this one renamed / recoloured (a centred popover). -->
<template>
    <form class="cb-dlg" data-gem-skin="dialog" @submit.prevent="save">
        <label class="cb-fl">{{ tr('Title, if you want one') }}
            <input ref="titleEl" v-model="t" type="text" maxlength="40" :placeholder="tr('Untitled board')" />
        </label>
        <div class="cb-fl">{{ tr('Surface') }}
            <div class="cb-sw">
                <button v-for="[k, label] in SURFACES" :key="k" type="button" class="cb-bsw big" :class="'surf-' + k"
                        v-gem-tooltip="tr(label)" :aria-label="tr(label)" :aria-pressed="s === k" @click="s = k"></button>
            </div>
        </div>
        <div class="cb-row"><span class="cb-sp"></span>
            <button class="cb-btn" type="button" @click="close()">{{ tr('Cancel') }}</button>
            <button class="cb-btn primary" type="submit">{{ create ? tr('Create board') : tr('Save') }}</button>
        </div>
    </form>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { SURFACES, type Surface } from '../model'
import { t as tr } from '../words'   // NEW (0.9.0); tr: t is the title here

const props = defineProps<{ title: string; surface: Surface; create: boolean; onSave: (title: string, surface: Surface) => void; close: () => void }>()
const t = ref(props.title)
const s = ref<Surface>(props.surface)
const titleEl = ref<HTMLInputElement | null>(null)
function save() { props.onSave(t.value, s.value); props.close() }
onMounted(() => titleEl.value?.focus())
</script>
