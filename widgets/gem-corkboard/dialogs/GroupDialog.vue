<!-- widgets/corkboard/dialogs/GroupDialog.vue: a group's name and its pin's due date (a centred popover). -->
<template>
    <form class="cb-dlg" data-gem-skin="dialog" @submit.prevent="save">
        <label class="cb-fl">{{ t('Name') }}
            <input ref="nameEl" v-model="n" type="text" maxlength="40" :placeholder="t('Release 1.0')" />
        </label>
        <div class="cb-fl">{{ t('Due date') }}
            <div class="cb-quick">
                <button v-for="q in quick" :key="q.label" type="button" class="cb-qb" :aria-pressed="(d || '') === (q.value || '')" @click="d = q.value">{{ t(q.label) }}</button>
            </div>
            <input v-model="d" type="date" :aria-label="t('Due date')" />
        </div>
        <div class="cb-row"><span class="cb-sp"></span>
            <button class="cb-btn" type="button" @click="close()">{{ t('Cancel') }}</button>
            <button class="cb-btn primary" type="submit">{{ create ? t('Create group') : t('Save') }}</button>
        </div>
    </form>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ymd, nextWeekday } from '../model'
import { t, words } from '../words'   // NEW (0.9.0)

const props = defineProps<{ name: string; due: string | null; create: boolean; onSave: (name: string, due: string | null) => void; close: () => void }>()
const n = ref(props.name)
const d = ref<string | null>(props.due)
const nameEl = ref<HTMLInputElement | null>(null)
const quick = [
    { label: words('None'), value: null }, { label: words('Today'), value: ymd(0) }, { label: words('Tomorrow'), value: ymd(1) },
    { label: words('Friday'), value: ymd(nextWeekday(5)) }, { label: words('Next week'), value: ymd(nextWeekday(1)) },
]
function save() { props.onSave(n.value, d.value || null); props.close() }
onMounted(() => nameEl.value?.focus())
</script>
