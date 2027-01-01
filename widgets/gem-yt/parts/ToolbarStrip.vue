<script setup lang="ts">
// GEM YT 0.18.0 (2026-11-26, plan-2026-11-25-gem-yt-compact.md, step 4): GEM YT in the toolbar, a 36 px strip. The page
// plays out of view (a 1 px holder: its sound keeps it running); ▣ and ☰ open a panel under the strip with the video or
// the list (ToolbarPanel.vue: the page moved over it, GEM Layer's surface.moveTo).
import { t } from '../words'   // NEW (0.31.0, GEM Layer's V3)

const props = defineProps<{
  title: string
  avatar?: string
  initial: string
  watching: boolean
  playing: boolean
  muted: boolean
  canNext: boolean
  /** play / pause and mute work in this GEM Layer */
  canMedia: boolean
  /** the panel that's open, if any */
  panel: 'video' | 'list' | null
}>()
const emit = defineEmits<{
  toggle: []
  next: []
  mute: []
  expand: [view: 'video' | 'list', anchor: HTMLElement]
}>()
function expand(view: 'video' | 'list', e: MouseEvent) { emit('expand', view, e.currentTarget as HTMLElement) }
</script>

<template>
  <div class="tb-strip">
    <span class="avatar" data-gem-skin="avatar"><img v-if="avatar" :src="avatar" alt="" draggable="false" /><template v-else>{{ initial }}</template></span>
    <!-- 0.21.0: GEM Layer's marquee: a long title scrolls -->
    <gem-marquee class="title" :text="props.title" :tip="true" />
    <button class="btn" data-gem-skin="toolbar-button" :disabled="!watching || !canMedia" v-gem-tooltip="playing ? t('Pause') : t('Play')" @click="emit('toggle')">{{ playing ? '⏸' : '▶' }}</button>
    <button class="btn" data-gem-skin="toolbar-button" :disabled="!canNext" v-gem-tooltip="{ content: t('Next video'), detail: t('What YouTube plays next (your queue first)') }" @click="emit('next')">⏭</button>
    <button class="btn" data-gem-skin="toolbar-button" v-gem-tooltip="muted ? t('Sound on') : t('Mute')" @click="emit('mute')">{{ muted ? '🔇' : '🔊' }}</button>
    <button class="btn" data-gem-skin="toolbar-button" :data-gem-state="panel === 'video' ? 'on' : undefined" :aria-pressed="panel === 'video'"
            v-gem-tooltip="{ content: watching ? t('Show the video') : t('Show YouTube'), detail: t('A panel under the toolbar; closing it keeps the sound playing') }"
            @click="expand('video', $event)">▣</button>
    <button class="btn" data-gem-skin="toolbar-button" :data-gem-state="panel === 'list' ? 'on' : undefined" :aria-pressed="panel === 'list'" :disabled="!watching"
            v-gem-tooltip="{ content: t('Up next and your queue'), detail: t('Pick what plays next; the video keeps playing') }"
            @click="expand('list', $event)">☰</button>
  </div>
</template>

<style scoped>
/* 0.28.0: the look is the skin's (avatar, toolbar-button and on); here the layout. The strip sits on GEM Layer's
   toolbar, not on GEM YT's page: its text is the theme's (a skin's page colours could be dark on a light toolbar) */
.tb-strip { display: flex; align-items: center; gap: 3px; height: 100%; min-width: 0; padding: 0 4px; color: var(--gem-fg, #e9eaee); }
.avatar { flex: 0 0 auto; display: grid; place-items: center; width: 24px; height: 24px; overflow: hidden; font-size: 11px; font-weight: 700; }
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.title { flex: 1 1 auto; min-width: 0; margin: 0 3px; overflow: hidden; font-size: 12px; font-weight: 600; }
.btn { flex: 0 0 auto; width: 26px; height: 26px; margin: 0; padding: 0; border: 0; color: inherit; background: none; font-size: 13px; cursor: pointer; appearance: none; }
.btn:disabled { cursor: default; }
</style>
