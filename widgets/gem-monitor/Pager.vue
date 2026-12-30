<!-- widgets/monitor/Pager.vue -->
<!--
    The page toggles that replace scrollbars: ‹ ● ○ ○ › (radio dots; "3 / 12" past PAGER_DOTS pages). Keys: ← → Home End.
-->
<template>
    <div v-if="count > 1" class="gm-pager" role="radiogroup" :aria-label="label ?? t('Pages')" @keydown="keys">
        <button type="button" class="gm-pager-arrow" data-gem-skin="icon-button" :disabled="page <= 0" :aria-label="t('Previous page')" tabindex="-1" @click="go(page - 1)">‹</button>
        <template v-if="count <= PAGER_DOTS">
            <button v-for="i in count" :key="i" type="button" role="radio" class="gm-pager-dot" data-gem-skin="page-step"
                    :aria-checked="i - 1 === page" :aria-label="t('Page {n} of {count}', { n: i, count })" v-gem-tooltip="t('Page {n} of {count}', { n: i, count })"
                    :tabindex="i - 1 === page ? 0 : -1" @click="go(i - 1)"></button>
        </template>
        <span v-else class="gm-pager-n" role="radio" aria-checked="true" tabindex="0" :aria-label="t('Page {n} of {count}', { n: page + 1, count })">{{ page + 1 }} / {{ count }}</span>
        <button type="button" class="gm-pager-arrow" data-gem-skin="icon-button" :disabled="page >= count - 1" :aria-label="t('Next page')" tabindex="-1" @click="go(page + 1)">›</button>
    </div>
</template>

<script setup lang="ts">
// CHANGED (1.11.0): no label: « Pages » in the language shown
import { t } from './words'
const props = defineProps<{ page: number; count: number; label?: string }>()
const emit = defineEmits<{ (e: 'go', page: number): void }>()
const PAGER_DOTS = 8

function go(p: number) { emit('go', Math.max(0, Math.min(props.count - 1, p))) }
function keys(e: KeyboardEvent) {
    const to = e.key === 'ArrowRight' ? props.page + 1 : e.key === 'ArrowLeft' ? props.page - 1
        : e.key === 'Home' ? 0 : e.key === 'End' ? props.count - 1 : null
    if (to === null) return
    e.preventDefault()
    go(to)
    requestAnimationFrame(() => ((e.currentTarget as HTMLElement | null)?.querySelector('.gm-pager-dot.on, .gm-pager-n') as HTMLElement | null)?.focus())
}
</script>
