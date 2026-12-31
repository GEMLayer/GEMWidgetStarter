<script setup lang="ts">
// A Classic shelf of the Video Club (2026-10-31, library-ui 2.0.0): the shared MediaShelf, plus what only movies
// have: a series shelf's season filter (it was inside MediaShelf before) and the watched / progress marks on the cases.
import { computed, ref, watch } from 'vue'
import { MediaShelf } from '@shared/library-ui'
import CaseMarks from './CaseMarks.vue'
import type { MovieItem } from './movie-types'
import { itemsForSeason, seasonLabel, seasonsFor, type SeasonFilter } from './seasons'
import { t as tr, tn } from './words.ts'   // NEW (0.26.1, GEM Layer's V3)

const props = defineProps<{
  title: string
  shelfId: string
  note?: string
  items: MovieItem[]
  selectedId?: string
}>()
const emit = defineEmits<{ (e: 'open', item: MovieItem): void; (e: 'menu', item: MovieItem, event: MouseEvent): void }>()
const shelf = ref<{ resetPosition: () => Promise<void> } | null>(null)
const season = ref<SeasonFilter>('all')
const isSeriesShelf = computed(() => props.shelfId.startsWith('series-'))
const seasons = computed(() => isSeriesShelf.value ? seasonsFor(props.items) : [])
const visibleItems = computed(() => itemsForSeason(props.items,season.value))
const visibleNote = computed(() => season.value === 'all'
  ? props.note
  : tn('{season} · {count} episode', '{season} · {count} episodes', visibleItems.value.length, { season: seasonLabel(season.value) }))

watch(() => props.shelfId, () => { season.value = 'all' })
watch(seasons, options => {
  if (season.value !== 'all' && !options.includes(season.value)) season.value = 'all'
})
</script>

<template>
  <MediaShelf
    ref="shelf"
    :title="title"
    :shelf-id="shelfId"
    :note="visibleNote"
    :items="visibleItems"
    :selected-id="selectedId"
    @open="emit('open', $event)"
    @menu="(item, event) => emit('menu', item, event)"
  >
    <template v-if="isSeriesShelf && seasons.length" #tools>
      <label class="glu-season-filter" data-gem-skin="picker">
        <span>{{ tr('Season') }}</span>
        <select v-model="season" :aria-label="tr('Filter {shelf} by season', { shelf: title })" @change="shelf?.resetPosition()">
          <option value="all">{{ tr('All seasons') }}</option>
          <option v-for="option in seasons" :key="option" :value="option">{{ seasonLabel(option) }}</option>
        </select>
      </label>
    </template>
    <template #marks="{ item }"><CaseMarks :item="item" /></template>
  </MediaShelf>
</template>
