<script setup lang="ts">
import { inject } from 'vue'
import type { WidgetSdk } from 'gem/widgets'
import { filesWords } from './words'
const { t, tn } = filesWords(inject<WidgetSdk>('widgetSdk'))   // NEW (0.28.0): its words in GEM Layer's language
import { iconFor } from 'gem/widgets'
import type { ListingEntry } from 'gem/widgets'

/* -----------------------------------------------
   Virtual list layout (L3b)
   Renders only the rows Widget.vue hands in (`indices`, from useVirtualList)
   inside a block translated to `offsetY`, in a container `totalHeight` tall.
   Rows not loaded yet render as same-height placeholders. One hidden sizer
   row (same classes) gives the row height: every row must stay one line.
------------------------------------------------ */
const props = defineProps<{
  indices: number[]
  rowAt: (index: number) => ListingEntry | undefined
  isSelected: (index: number) => boolean
  iconKeyOf: (entry: ListingEntry) => string
  /** A folder shortcut that opens outside GEM Layer: badged. */
  opensElsewhere?: (entry: ListingEntry) => boolean
  /** 0.8.9: a GEM Layer shortcut's folder count (2-4, side by side), else 0: badged with the number. */
  paneCountOf?: (entry: ListingEntry) => number
  /** 0.8.6: on the clipboard as cut (shown faded until the clipboard changes). */
  isCut?: (entry: ListingEntry) => boolean
  totalHeight: number
  offsetY: number
  bindSizer: (el: any) => void
  bindRows: (el: any) => void
  iconsTick: number
  sourceId: string
  folderDropTarget?: string | null
}>()

const emit = defineEmits<{
  (e: 'rowDown', payload: { index: number; ev: PointerEvent }): void
  (e: 'rowMove', payload: { x: number; y: number }): void
  (e: 'rowUp', payload: { index: number }): void
  (e: 'dblclick', payload: { index: number }): void
}>()

function iconOf(e: ListingEntry): string {
  return iconFor({ iconKey: props.iconKeyOf(e), kind: e.Kind, ext: e.Ext })
}
function iconIsImg(e: ListingEntry): boolean {
  const icon = iconOf(e)
  return icon.startsWith('data:') || icon.startsWith('http') || icon.startsWith('/')
}
function keyOf(i: number): string {
  return props.rowAt(i)?.Name ?? `\u0000placeholder:${i}`
}
/** 0.19.0: the row's states for its skin (Widget.vue's <style skin>): cut, hidden, the drop's target folder. */
function rowState(i: number): string | undefined {
  const r = props.rowAt(i)
  if (!r) return undefined
  return [props.isCut?.(r) ? 'cut' : '', r.Hidden ? 'hidden' : '', r.FullPath === props.folderDropTarget ? 'drop' : '']
    .filter(Boolean).join(' ') || undefined
}
</script>

<template>
  <div class="list-root" :data-icons="iconsTick" :style="{ height: totalHeight + 'px' }">
    <div class="list-rows" :ref="bindRows" :style="{ transform: `translateY(${offsetY}px)` }" role="listbox" aria-multiselectable="true" :aria-label="t('Files')">
      <template v-for="i in indices" :key="keyOf(i)">
        <button
          v-if="rowAt(i)"
          class="row"
          data-gem-skin="row"
          role="option"
          :aria-selected="isSelected(i) ? 'true' : 'false'"
          :data-gem-state="rowState(i)"
          :data-gem-key="rowAt(i)!.Name"
          :data-path="rowAt(i)!.FullPath"
          :data-index="i"
          :data-kind="rowAt(i)!.Kind"
          @pointerdown.stop="(ev) => emit('rowDown', { index: i, ev })"
          @pointermove.stop="(ev) => emit('rowMove', { x: ev.clientX, y: ev.clientY })"
          @click.stop.prevent="() => emit('rowUp', { index: i })"
          @dblclick.stop.prevent="() => emit('dblclick', { index: i })"
        >
          <div class="icon" data-gem-skin="icon">
            <img v-if="iconIsImg(rowAt(i)!)" :src="iconOf(rowAt(i)!)" alt="" />
            <span v-else>{{ iconOf(rowAt(i)!) }}</span>
            <span v-if="opensElsewhere?.(rowAt(i)!)" class="lnk-elsewhere" data-gem-skin="badge" :title="t('Opens in the system’s file manager, not GEM Layer')">↗</span>
            <span v-else-if="paneCountOf?.(rowAt(i)!)" class="lnk-elsewhere lnk-panes" data-gem-skin="badge" :title="t('Opens {count} folders side by side in GEM Layer', { count: paneCountOf!(rowAt(i)!) })">{{ paneCountOf!(rowAt(i)!) }}</span>
            <span v-if="rowAt(i)!.Hidden" class="hid-badge" data-gem-skin="hidden-badge" :data-gem-state="rowAt(i)!.System ? 'protected' : undefined" :title="rowAt(i)!.System ? t('Protected system file (hidden and system)') : t('Hidden')">{{ rowAt(i)!.System ? '🛡' : '◌' }}</span>
          </div>
          <div
            class="name"
            data-gem-skin="name"
            :data-rename-id="rowAt(i)!.FullPath"
            :data-rename-value="rowAt(i)!.Name"
            :data-widget-id="sourceId"
          >{{ rowAt(i)!.Name }}</div>
        </button>
        <div v-else class="row placeholder" data-gem-skin="row" :data-index="i" aria-hidden="true">
          <div class="icon" />
          <div class="name">&nbsp;</div>
        </div>
      </template>
    </div>

    <!-- Row-height probe for useVirtualList (never visible, never scrolls away). 0.19.0: the row's slot too, so a
         skin's border is measured -->
    <div class="row sizer" data-gem-skin="row" :ref="bindSizer" aria-hidden="true">
      <div class="icon" />
      <div class="name">X</div>
    </div>
  </div>
</template>

<style scoped>
/* 0.19.0 (2026-12-13): the look (borders, fills, selected, cut, the drop target, badges' colours, hidden's italics)
   is the skin's: Widget.vue's <style skin>. Here: the structure. */

/* ================ LIST CONTAINER ================ */
.list-root {
  position: relative;
}

.list-rows {
  display: grid;
  gap: var(--space-xs);
  will-change: transform;
}

.sizer {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  visibility: hidden;
  pointer-events: none;
}

.placeholder { opacity: 0.35; }

/* Base icon size for LIST (scoped to this layout only) */
.list-root .icon {
  position: relative;
  width: calc(var(--base-font-size) * 1.4);
  height: calc(var(--base-font-size) * 1.4);
  flex: 0 0 calc(var(--base-font-size) * 1.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

/* A folder shortcut that opens outside GEM Layer (shortcuts:probe opensElsewhere, 2026-10-18) */
/* 0.8.9: a GEM Layer shortcut's folder count (the ↗ badge's place and look, a number) */
.lnk-panes {
  min-width: 1.1em;
  text-align: center;
  font-weight: 700;
}

.lnk-elsewhere {
  position: absolute;
  right: -3px;
  bottom: -3px;
  font-size: 0.6em;
  line-height: 1;
  padding: 1px 2px;
  pointer-events: auto;
}

.list-root .icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* Generic row styling (shared base) */
.row {
  color: inherit;
  border-radius: var(--local-radius);
  display: flex;
  flex-direction: row;
  gap: var(--local-spacing);
  align-items: center;
  min-height: calc(var(--base-font-size) * 2.4);
  padding: var(--space-xs) var(--space-sm);
  box-sizing: border-box;
  font-size: var(--local-font-md);
  text-align: var(--items-row-text-align, left);
  cursor: var(--gem-cursor-item, default);   /* 0.16.4: the arrow on what you select (GEM Layer's cursor handle) */
}

.row:focus,
.row:focus-visible {
  outline: none !important;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: var(--items-name-text-align, left);
  flex: 1 1 auto;
  min-width: 0;
  display: block;
}

/* 0.11.1: hidden files (and protected system files: hidden AND system), shown when the user shows them
   (GEM Layer ▸ Files & drives): a badge on the icon's top-left corner and the name in italics. Not faded:
   faded is cut (on the clipboard). */
.hid-badge {
  position: absolute;
  left: -3px;
  top: -3px;
  font-size: 0.55em;
  line-height: 1;
  padding: 1px 2px;
  pointer-events: auto;
}
</style>