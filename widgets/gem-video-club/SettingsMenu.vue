<script setup lang="ts">
// widgets/media-library/SettingsMenu.vue
//
// The library's settings panel (⚙): how the library and a focused title are shown, the media
// folders and their scan, and the optional TMDB connection. It only reports choices: the widget
// acts on them. The media folders are this Video Club's own (one hub's Video Club on movies, another on vacation
// videos), so they stay here rather than on GEM Layer's settings page.
import { ref } from 'vue'
import { LibraryMenu } from '@shared/library-ui'
import type { DisplayMode, Progress } from './context'
import type { ScanState } from './useLibraryScan'
import { sourceLabel } from './useLibraryScan'
import type { TmdbState } from './useTmdbMatching'
import type { TmdbProgress } from './tmdb'
import type { BackgroundMode } from './useParkedPlayback'
import { t as tr, tn, words } from './words.ts'   // NEW (0.26.1, GEM Layer's V3)
import tmdbLogo from './assets/tmdb-logo.png?inline'   // NEW (0.23.0): TMDB's attribution, with its logo

defineProps<{
  displayMode: DisplayMode
  backgroundMode: BackgroundMode
  /** GEM Layer can show the movie in the tray card (sdk.video()). */
  canShowPicture: boolean
  sources: string[]
  canAddSource: boolean
  canScan: boolean
  scanState: ScanState
  scanWarnings: string[]
  scanTruncated: boolean
  scannedCount: number
  artworkProgress: Progress | null
  tmdbArtworkProgress: Progress | null
  tmdb: {
    available: boolean
    secretSet: boolean
    secretHint?: string
    hosts: readonly string[]
    busy: boolean
    state: TmdbState
    progress: TmdbProgress | null
    message: string
    canMatch: boolean
  }
}>()
const emit = defineEmits<{
  (e:'display-mode', mode:DisplayMode):void
  (e:'background-mode', mode:BackgroundMode):void
  (e:'add-source'):void
  (e:'remove-source', path:string):void
  (e:'scan'):void
  (e:'tmdb-connect'):void
  (e:'tmdb-forget'):void
  (e:'tmdb-match'):void
}>()

const BACKGROUND_CHOICES: ReadonlyArray<{ id:BackgroundMode; label:string; hint:string }> = [
  // CHANGED (0.26.1): in English (words), translated where shown
  { id:'sound', label:words('Keep playing audio when hidden'), hint:words('Switching tabs or folding the sidebar keeps the sound going (light on the processor); the picture comes back where it is.') },
  { id:'picture', label:words('Keep playing when hidden'), hint:words('The movie goes on in its card in the operations tray, picture and all. Uses more of the graphics chip while the card shows.') },
  { id:'off', label:words('Pause when hidden'), hint:words('Leaving the Video Club stops the movie; it reopens paused where it was.') },
]

// library-ui's LibraryMenu (0.11.0, 2026-11-01: the Game Shop's ⚙, made from this one): the panel, its tabs and
// closing on a click outside are its; the content and the choices stay here.
const menu = ref<InstanceType<typeof LibraryMenu> | null>(null)
const TABS = [{ id:'display', label:words('Display'), icon:'◫' }, { id:'library', label:words('Library'), icon:'▦' }]   // shown translated (LibraryMenu: t(label))

function close() {
  menu.value?.close()
}

function pickDisplayMode(mode: DisplayMode) {
  emit('display-mode', mode)
  close()
}

function addSource() {
  close()
  emit('add-source')
}

defineExpose({ close, open:(tab?: string) => menu.value?.open(tab) })
</script>

<template>
  <LibraryMenu ref="menu" :label="words('Video Club settings')" :tabs="TABS">
    <template #default="{ tab }">
      <template v-if="tab === 'display'">
        <p class="glu-menu-label">{{ tr('Look') }}</p>
        <div class="glu-choices" role="radiogroup" :aria-label="tr('Library look')">
          <button type="button" role="radio" data-gem-skin="choice" data-gem-skin-kind="button" :aria-checked="displayMode === 'video-club'" @click="pickDisplayMode('video-club')">
            <span aria-hidden="true">⌂</span><b>Video Club</b><small>{{ tr('Walk the showroom aisle and open a case at the counter.') }}</small>
          </button>
          <button type="button" role="radio" data-gem-skin="choice" data-gem-skin-kind="button" :aria-checked="displayMode === 'classic'" @click="pickDisplayMode('classic')">
            <span aria-hidden="true">▤</span><b>{{ tr('Classic') }}</b><small>{{ tr("Scroll the shelves and read a title's details page.") }}</small>
          </button>
        </div>
        <div class="glu-menu-heading ruled"><p class="glu-menu-label">{{ tr('Playback') }}</p></div>
        <div role="radiogroup" :aria-label="tr('When the Video Club is hidden')">
          <label v-for="choice in BACKGROUND_CHOICES" :key="choice.id" class="glu-toggle" :class="{ disabled:choice.id === 'picture' && !canShowPicture }">
            <input type="radio" name="media-library-background" :value="choice.id" :checked="backgroundMode === choice.id" :disabled="choice.id === 'picture' && !canShowPicture" @change="emit('background-mode', choice.id)" />
            <span><b>{{ tr(choice.label) }}</b><small>{{ choice.id === 'picture' && !canShowPicture ? tr('Needs a newer GEM Layer.') : tr(choice.hint) }}</small></span>
          </label>
        </div>
      </template>
      <template v-else>
        <div class="glu-menu-heading"><p class="glu-menu-label">{{ tr('Media folders') }}</p><small>{{ sources.length }}</small></div>
        <ul v-if="sources.length" class="glu-menu-list">
          <li v-for="source in sources" :key="source" v-gem-tooltip="source"><span><b>{{ sourceLabel(source) }}</b><small>{{ source }}</small></span><button type="button" :aria-label="tr('Remove {folder}', { folder: sourceLabel(source) })" @click="emit('remove-source', source)">×</button></li>
        </ul>
        <p v-else class="glu-menu-empty">{{ tr('No folders selected yet.') }}</p>
        <p class="glu-menu-status">{{ tr("This Video Club's own: another one on the hub can show other folders.") }}</p>
        <p v-if="scanWarnings.length" class="glu-menu-note" v-gem-tooltip="scanWarnings.join('\n')">{{ tn('{count} folder warning', '{count} folder warnings', scanWarnings.length) }}</p>
        <p v-if="scanTruncated" class="glu-menu-note">{{ tr('Some folders are nested too deep to read; showing {count} videos.', { count: scannedCount }) }}</p>
        <p v-if="artworkProgress" class="glu-menu-note">{{ tr('Preparing artwork {done}/{total}…', { done: artworkProgress.completed, total: artworkProgress.total }) }}</p>
        <p v-if="tmdbArtworkProgress" class="glu-menu-note">{{ tr('Importing TMDB artwork {done}/{total}…', { done: tmdbArtworkProgress.completed, total: tmdbArtworkProgress.total }) }}</p>
        <button class="glu-menu-add" type="button" :disabled="!canAddSource" @click="addSource"><span aria-hidden="true">＋</span>{{ tr('Add media folder') }}</button>
        <!-- CHANGED (0.25.1, Guillaume: a scan for the files, and one online): "Scan the folders" (was "Scan again") -->
        <button v-if="sources.length && canScan" class="glu-menu-quiet" type="button" :disabled="scanState === 'scanning'" @click="emit('scan')"><span aria-hidden="true">↻</span>{{ scanState === 'scanning' ? tr('Scanning the folders…') : tr('Scan the folders') }}</button>
        <p v-if="sources.length && canScan && tmdb.secretSet" class="glu-menu-status">{{ tr('Finds new and removed videos; new titles are matched with TMDB.') }}</p>
        <!-- NEW (0.25.1): without TMDB, what a scan does and doesn't, and the way to more -->
        <p v-else-if="sources.length && canScan && tmdb.available" class="glu-menu-status">{{ tr("A scan adds new videos to the Video Club, but without TMDB they aren't sorted, and their covers are taken from the videos themselves. For the best experience, connect TMDB: GEM Layer guides you through the free setup.") }} <button type="button" class="media-library-tmdb-nudge" :disabled="tmdb.busy" @click="emit('tmdb-connect')">{{ tr('Connect TMDB') }}</button></p>

        <div class="glu-menu-heading ruled"><p class="glu-menu-label">{{ tr('TMDB metadata') }}</p><small>{{ tmdb.state === 'ready' ? '✓' : tmdb.state === 'matching' ? '…' : 'β' }}</small></div>
        <div class="media-library-tmdb-secret" :class="{ connected:tmdb.secretSet }">
          <span>{{ tmdb.secretSet ? tr('Token saved {hint}', { hint: tmdb.secretHint ?? '' }).trim() : tr('No API token saved') }}</span>
          <small>{{ tmdb.secretSet ? tr('Sent only to {hosts}', { hosts: tmdb.hosts.join(', ') }) : tr('Enter it through GEM Layer’s protected field.') }}</small>
        </div>
        <p class="media-library-tmdb-privacy">{{ tr('Stored OS-protected by GEM Layer. This widget never receives the token.') }}</p>
        <div class="glu-menu-actions">
          <button type="button" :disabled="!tmdb.available || tmdb.busy || tmdb.state === 'matching'" @click="emit('tmdb-connect')">{{ tmdb.busy ? tr('Please wait…') : tmdb.secretSet ? tr('Replace token') : tr('Connect TMDB') }}</button>
          <button v-if="tmdb.secretSet" type="button" :disabled="tmdb.busy || tmdb.state === 'matching'" @click="emit('tmdb-forget')">{{ tr('Forget token') }}</button>
          <button class="wide" type="button" :disabled="!tmdb.canMatch || !scannedCount" @click="emit('tmdb-match')">
            {{ tmdb.state === 'matching' ? tr('Matching {done}/{total}…', { done: tmdb.progress?.completed ?? 0, total: tmdb.progress?.total ?? scannedCount }) : tmdb.state === 'ready' ? tr('Refresh matches') : tr('Match with TMDB') }}
          </button>
        </div>
        <p v-if="tmdb.message" class="media-library-tmdb-status" :class="{ error:tmdb.state === 'error' }">{{ tmdb.message }}</p>
        <!-- CHANGED (0.23.0): TMDB's required notice, word for word (API Terms of Use, 3), with its logo (smaller than ours).
             0.26.1: the notice stays in English in every language (its wording is TMDB's); the sentence after it is ours -->
        <p class="media-library-tmdb-credit"><img :src="tmdbLogo" alt="TMDB" style="height:10px;width:auto;vertical-align:middle;margin-right:5px;"> This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB. {{ tr('Posters and episode stills are cached by GEM Layer.') }}</p>
      </template>
    </template>
  </LibraryMenu>
</template>
