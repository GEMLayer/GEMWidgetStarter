<script setup lang="ts">
// What the Video Club draws on a case (2026-10-31, library-ui 2.0.0; it was inside LibraryCase before): the watched
// mark and the progress bar. Placed in the shared case's `marks` slot.
import type { MovieItem } from './movie-types'
import { t as tr } from './words.ts'   // NEW (0.26.1, GEM Layer's V3)

defineProps<{ item: MovieItem }>()
</script>

<template>
  <span v-if="item.watched" class="glu-case-watched" v-gem-tooltip="tr('Watched')" :aria-label="tr('Watched')">✓</span>
  <span v-if="item.progress" class="glu-case-progress" :aria-label="tr('Partly watched')">
    <span :style="{ width: `${Math.round(item.progress * 100)}%` }"></span>
  </span>
</template>
