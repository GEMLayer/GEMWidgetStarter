<script setup lang="ts">
// 0.25.0: GEM YT's bar, out of Widget.vue: Standard mode's (the page's moves, then chips: sound, ad blocking, Tiles,
// GEM YT) and GEM YT mode's (Page, Tag, Order, Show, the search, Channels). Widget.vue keeps the state (parts/barState.ts).
// Its look is the widget's skin (the bar's slots); its text buttons, lists and fields are GEM Layer's controls.
import { inject } from 'vue'
import { GEM_YT_BAR } from './barState'
import { t, tn } from '../words'   // NEW (0.31.0, GEM Layer's V3)

const {
  PAGES, SORTS, FILTERS, hasPages, narrow, mode, showStandard, showPage, showPages,
  page, home, sound, shield, showBlocking, mobile, tilesOn, toggleTiles,
  scanInfo, channelBackLabel, closeChannel, channels, byName, loading, stocking,
  tags, tagId, currentTag, picked, naming, nameDraft, nameInput, confirmingDelete, setTag, startNaming, commitName, deleteTag,
  tagSuggestions, savePick, setPicked, sortBy, setSort, toStart, filter, setFilter, filterCounts, filterLabel, topicChoices,
  hiddenHere, showEverything, query, hasMenu, openChannelList, jump, ribbonLook, setRibbon, reloadHere,
} = inject(GEM_YT_BAR)!
</script>

<template>
  <div class="bar" data-gem-skin="bar" :class="{ std: mode === 'standard', narrow }">
    <template v-if="mode === 'standard'">
      <!-- 0.19.0: the standard bar restyled: the page's moves in one group, then chips -->
      <div class="seg" data-gem-skin="seg" role="group" :aria-label="t('Page')">
        <button data-gem-skin="seg-button" v-gem-tooltip="t('Back')" @click="page.back()">‹</button>
        <button data-gem-skin="seg-button" v-gem-tooltip="t('Forward')" @click="page.forward()">›</button>
        <button data-gem-skin="seg-button" v-gem-tooltip="t('Reload')" @click="page.reload()">⟳</button>
        <button data-gem-skin="seg-button" v-gem-tooltip="t('YouTube’s home')" @click="home">⌂</button>
      </div>
      <span class="spacer"></span>
      <span v-if="mobile" class="badge" v-gem-tooltip="{ content: t('YouTube’s mobile site'), detail: t('The widget is narrow. Settings: always desktop') }">📱</span>
      <button v-if="sound.playing || sound.muted" class="chip" data-gem-skin="chip" @click="page.mute(!sound.muted)"
              v-gem-tooltip="sound.muted ? t('Sound off: turn it on') : t('Playing: turn the sound off')">{{ sound.muted ? '🔇' : '🔊' }}</button>
      <button v-if="shield" class="chip shield" data-gem-skin="chip" :data-gem-state="shield.on ? undefined : 'off'" @click="showBlocking"
              v-gem-tooltip="shield.on ? tn('{count} ad or tracker blocked on this page', '{count} ads and trackers blocked on this page', shield.page) : t('Ad blocking is off here')">
        🛡 {{ shield.on ? shield.page : t('off') }}
      </button>
      <button class="chip" data-gem-skin="chip" :data-gem-state="tilesOn ? 'on' : undefined" @click="toggleTiles"
              v-gem-tooltip="tilesOn ? { content: t('Videos in tiles'), detail: t('The video, Up next, the comments, the channel. Click for YouTube’s whole page') } : { content: t('YouTube’s whole page'), detail: t('Click for videos in tiles') }">▤ {{ t('Tiles') }}</button>
      <button v-if="hasPages" class="chip" data-gem-skin="chip" data-gem-state="mode" @click="showPages" v-gem-tooltip="{ content: 'GEM YT', detail: t('Your channels: Feed, Creators, Discover') }">▦ GEM YT</button>
    </template>
    <template v-else>
      <!-- 0.4.0: GEM YT's pages -->
      <div class="grp pages" data-gem-skin="group" role="tablist" :aria-label="t('Page')">
        <span class="grp-label" data-gem-skin="group-label">{{ t('Page') }}</span>
        <button v-for="p in PAGES" :key="p.value" class="page-btn" data-gem-skin="page-tab" role="tab"
                :aria-selected="mode === p.value" v-gem-tooltip="t(p.title)" @click="mode === p.value ? undefined : showPage(p.value)">{{ p.icon }} {{ t(p.label) }}</button>
      </div>
      <!-- GEM Layer reading your channels once (a job: its card, with Pause and Stop, is in the operations tray while GEM YT isn't on screen) -->
      <span v-if="scanInfo?.running" class="scan-chip" data-gem-skin="scan" role="status"
            v-gem-tooltip="{ content: t('Scanning your channels'), detail: t('GEM Layer reads each channel once (videos, tags, banner), slowly, even with GEM YT closed. Pause or stop it in the operations tray.') }">
        <span class="scan-dot" aria-hidden="true"></span>{{ scanInfo.done }} / {{ scanInfo.total }}
      </span>
      <!-- 0.3.6: the bar in labelled groups: Tag (which channels; 0.4.0: the aisles are tags), Show (which of them), the search, Channels (the list) -->
      <button v-if="mode === 'channel'" class="btn" v-gem-tooltip="channelBackLabel" @click="closeChannel">‹ {{ channelBackLabel }}</button>
      <template v-if="mode !== 'discover' && mode !== 'channel'">
      <div v-if="channels.length" class="grp" data-gem-skin="group" role="group" :aria-label="t('Tag')">
        <span class="grp-label" data-gem-skin="group-label">{{ t('Tag') }}</span>
        <label class="pick" v-gem-tooltip="t('Your tags: your channels grouped your way')">
          <span>▤</span>
          <select :value="tagId ?? (picked.length ? '__picked' : '')" @change="setTag">
            <option value="">{{ t('Every channel ({count})', { count: channels.length }) }}</option>
            <option v-if="picked.length && !tagId" value="__picked">{{ t('Picked channels ({count})', { count: picked.length }) }}</option>
            <option v-for="a in tags.aisles" :key="a.id" :value="a.id">{{ a.name }} ({{ a.channels.length }})</option>
            <optgroup v-if="tagSuggestions.length" :label="t('Your creators’ own tags')">
              <option v-for="s in tagSuggestions" :key="s.term" :value="`topic:${s.term}`">{{ s.term }} ({{ s.channels.length }})</option>
            </optgroup>
            <option value="__new">+ {{ t('New tag…') }}</option>
          </select>
        </label>
        <template v-if="naming">
          <input ref="nameInput" v-model="nameDraft" class="tag-name" maxlength="40"
                 :placeholder="naming.mode === 'rename' ? t('The tag’s name') : t('New tag’s name')"
                 @keydown.enter.prevent="commitName" @keydown.esc.prevent="naming = null" />
          <button class="btn icon" data-gem-skin="icon-button" v-gem-tooltip="t('Done')" @click="commitName">✓</button>
          <button class="btn icon" data-gem-skin="icon-button" v-gem-tooltip="t('Cancel')" @click="naming = null">✕</button>
        </template>
        <template v-else-if="currentTag">
          <button class="btn icon" data-gem-skin="icon-button" v-gem-tooltip="t('Rename this tag')" @click="startNaming({ mode: 'rename' })">✎</button>
          <button v-if="!confirmingDelete" class="btn icon" data-gem-skin="icon-button" v-gem-tooltip="t('Delete this tag (you still follow its channels)')" @click="confirmingDelete = true">🗑</button>
          <template v-else>
            <span class="hint">{{ t('Delete “{name}”?', { name: currentTag.name }) }}</span>
            <button class="btn danger" data-gem-skin="danger-button" @click="deleteTag">{{ t('Delete') }}</button>
            <button class="btn" @click="confirmingDelete = false">{{ t('Keep') }}</button>
          </template>
        </template>
        <template v-else-if="picked.length">
          <button class="btn" v-gem-tooltip="t('Keep the picked channels as a tag')" @click="savePick">{{ t('Save as tag') }}</button>
          <button class="btn icon" data-gem-skin="icon-button" v-gem-tooltip="t('Clear the pick: every channel again')" @click="setPicked([])">✕</button>
        </template>
      </div>
      <template v-if="mode !== 'feed'">
      <div v-if="channels.length" class="grp" data-gem-skin="group" role="group" :aria-label="t('Order')">
        <span class="grp-label" data-gem-skin="group-label">{{ t('Order') }}</span>
        <label class="pick" v-gem-tooltip="t('The order of your channels')">
          <span>⇅</span>
          <select :value="sortBy" @change="setSort">
            <option v-for="o in SORTS" :key="o.value" :value="o.value">{{ t(o.label) }}</option>
          </select>
        </label>
        <button class="btn icon" data-gem-skin="icon-button" v-gem-tooltip="t('Back to the start')" @click="toStart">⇤</button>
      </div>
      <div v-if="channels.length" class="grp" data-gem-skin="group" role="group" :aria-label="t('Show')">
        <span class="grp-label" data-gem-skin="group-label">{{ t('Show') }}</span>
        <label class="pick" v-gem-tooltip="t('Which of your channels the page shows (and the list)')">
          <span>⚲</span>
          <select :value="filter" @change="setFilter">
            <option v-for="f in FILTERS" :key="f.value" :value="f.value">{{ t(f.label) }} ({{ filterCounts.get(f.value) ?? 0 }})</option>
            <option v-if="filter.startsWith('topic:') && !topicChoices.some(x => x.value === filter)" :value="filter">{{ filterLabel(filter) }} (0)</option>
          </select>
        </label>
        <template v-if="hiddenHere">
          <span class="hint">{{ tn('{count} hidden', '{count} hidden', hiddenHere) }}</span>
          <button class="btn" v-gem-tooltip="t('Clear the filter and the search')" @click="showEverything">{{ t('Show all') }}</button>
        </template>
      </div>
      <span v-if="channels.length" class="search-wrap">
        <input v-model="query" class="search" type="search" :placeholder="`⌕  ${t('Search your channels')}`"
               v-gem-tooltip="t('Names, descriptions, keywords and the titles of the videos known')" />
      </span>
      <span v-else class="spacer"></span>
      <div v-if="channels.length" class="grp" data-gem-skin="group" role="group" :aria-label="t('Channels')">
        <span class="grp-label" data-gem-skin="group-label">{{ t('Channels') }}</span>
        <button v-if="hasMenu" class="btn list-btn"
                v-gem-tooltip="currentTag ? t('Your channels: check them to put them in “{name}”', { name: currentTag.name }) : t('Your channels: go to one, or check some to show only those')"
                @click="openChannelList">
          ▦ {{ currentTag ? t('Edit the tag') : picked.length ? t('Picked ({count})', { count: picked.length }) : t('Go to or pick') }} ▾
        </button>
        <label v-else class="pick" v-gem-tooltip="t('Open a channel’s videos')">
          <span>▦</span>
          <select :value="''" @change="jump">
            <option value="" disabled>{{ t('Go to…') }}</option>
            <option v-for="c in byName" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </label>
      </div>
      </template>
      <span v-else class="spacer"></span>
      </template>
      <span v-else class="spacer"></span>
      <span v-if="loading || stocking" class="hint">{{ t('Reading…') }}</span>
      <button v-if="ribbonLook === 'off'" class="btn icon" data-gem-skin="icon-button" v-gem-tooltip="t('Show the ribbon (your picture, the creator’s banner, the plaque)')" @click="setRibbon('banner')">▭</button>
      <button class="btn icon" data-gem-skin="icon-button" @click="reloadHere"
              :disabled="loading || stocking" v-gem-tooltip="t('Read YouTube again')">⟳</button>
      <button class="btn" @click="showStandard()" v-gem-tooltip="t('Standard mode: YouTube’s own pages')">▶ YouTube</button>
    </template>
  </div>
</template>

<style scoped>
/* 0.25.0: the bar's layout; its look is in the skin (Widget.vue's <style skin>: bar, group, seg, chip, page-tab, …) */
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 5px 6px; flex: 0 0 auto; }
.bar button { min-width: 2em; }
/* The buttons the skin draws start bare (no browser look under a skin that draws nothing) */
.seg button, .chip, .page-btn, .btn.icon, .btn.danger { appearance: none; margin: 0; border: 0; color: inherit; background: none; cursor: pointer; }
.btn { height: 26px; padding: 0 10px; font-size: 11px; white-space: nowrap; }
.btn:disabled { cursor: default; }
.btn.icon { min-width: 26px; padding: 0 6px; }
/* 0.3.6: the bar's groups (a box, a small label) */
.grp { position: relative; display: flex; align-items: center; gap: 4px; padding: 13px 5px 4px; }
.grp-label { position: absolute; top: 2px; left: 8px; font: 700 8px/1.2 "Segoe UI", system-ui, sans-serif; letter-spacing: .16em; text-transform: uppercase; pointer-events: none; }
.page-btn { height: 26px; padding: 0 10px; font-size: 11px; white-space: nowrap; }
.pick { display: inline-flex; align-items: center; gap: 4px; height: 26px; min-width: 120px; }
.pick > span { flex: 0 0 auto; opacity: .75; font-size: 12px; }
.pick select { height: 26px; font-size: 11px; }
.search-wrap { display: flex; flex: 1 1 auto; justify-content: center; min-width: 160px; }
.search-wrap .search { width: min(420px, 100%); height: 30px; padding: 0 14px; border-radius: 15px; font-size: 12px; }
/* 0.3.3: naming a tag */
.tag-name { width: 150px; height: 24px; padding: 0 6px; font-size: 11px; }
.list-btn { height: 26px; padding: 0 9px; white-space: nowrap; }
.hint { font-size: 11px; opacity: .7; padding: 0 4px; }
.spacer { flex: 1 1 auto; }
.badge { opacity: 0.7; padding: 0 2px; }
/* 0.11.1: a narrow widget: the bar's groups fill their rows (justified), their pickers and buttons stretch
   (0.25.0: from the widget's settled width, was a container query) */
.bar.narrow > .grp, .bar.narrow > .search-wrap { flex: 1 1 auto; }
.bar.narrow > .grp > .pick, .bar.narrow > .grp > .list-btn { flex: 1 1 auto; }
.bar.narrow > .grp > .pick select { flex: 1 1 auto; min-width: 0; }
.bar.narrow > .grp.pages > .page-btn { flex: 1 1 0; }
.bar.narrow > .search-wrap .search { width: 100%; }
/* 0.19.0: the standard bar: a segmented group for the page's moves, chips for the rest */
.bar.std { gap: 6px; padding: 6px 8px; }
.seg { display: flex; height: 28px; overflow: hidden; }
.seg button { width: 30px; min-width: 0; height: 100%; padding: 0; font-size: 15px; line-height: 1; }
.seg button + button { border-left: 1px solid color-mix(in srgb, var(--my-line) 55%, transparent); }
.chip { display: inline-flex; align-items: center; gap: 5px; height: 28px; min-width: 0; padding: 0 11px;
  font: 600 11px/1 "Segoe UI", system-ui, sans-serif; letter-spacing: .02em; white-space: nowrap; }
.shield { min-width: 3.5em; font-variant-numeric: tabular-nums; }
.scan-chip { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 9px;
  font: 600 11px/1 "Segoe UI", system-ui, sans-serif; font-variant-numeric: tabular-nums; white-space: nowrap; }
.scan-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--my-accent); animation: scan-pulse 1.6s ease-in-out infinite; }
@keyframes scan-pulse { 50% { opacity: .3; } }
@media (prefers-reduced-motion: reduce) { .scan-dot { animation: none; } }
</style>
