<script setup lang="ts">
// widgets/favorites/FavoriteDialog.vue (0.2.0, 2026-10-28): adding or editing a favorite, or a new folder.
// Shown by the host in the middle of the window (ui.openPopover placement 'center', useFavoritesDialog.ts):
// its title bar reads "Favorites — <title>", written by the host. It was this widget's own full-window
// backdrop until 0.1.x; widgets don't draw over the shell themselves.
//
// A place already a favorite: the user chooses (the service never adds it twice on its own):
//   Replace it   the existing favorite takes this name, these folders and this folder of favorites
//   Keep both    added anyway (addFavorite / updateFavorite opts.allowDuplicate)
//   Cancel
import { computed, inject, nextTick, onMounted, ref } from 'vue'
import type { FavoriteTreeNode, WidgetSdk } from 'gem/widgets'
import { guessLabelFromPath, type FavoriteDialogProps } from './favorites.model'
import { favWords } from './words'


const props = defineProps<FavoriteDialogProps>()
const sdk = inject<WidgetSdk>('widgetSdk')
// NEW (0.9.0, 2026-12-30; GEM Layer's V3): its words in GEM Layer's language (words.ts)
const { t } = favWords(sdk)

const MAX_LOCATIONS = 4
const mode = ref<'item' | 'folder'>(props.mode)
const locations = ref<string[]>(props.locations?.length ? props.locations.slice(0, MAX_LOCATIONS) : [''])
const label = ref(props.label ?? '')
const parentId = ref(props.parentId ?? '')
const error = ref<string | null>(props.notice ?? null)
const saving = ref(false)
const folders = ref<Array<{ id: string; label: string; depth: number }>>([])
const tree = ref<FavoriteTreeNode[]>([])
/** The favorite that already opens this place, while the user chooses. CHANGED (0.9.0): <folder>, the folder of
 * favorites it's in (null: the top level), so the sentence is whole in every language (conflictText). */
const conflict = ref<{ id: string; label: string; folder: string | null } | null>(null)
const firstInput = ref<HTMLInputElement | null>(null)

const filled = computed(() => locations.value.map(l => l.trim()).filter(Boolean))
const placeholder = computed(() => {
  if (mode.value === 'folder') return t('New folder')
  const names = filled.value.map(guessLabelFromPath).filter(Boolean)
  return names.length ? names.join(' + ') : t('Downloads')
})
// NEW (0.6.0, web favorites): its side of the bar, at the top level. Not chosen: its first place's (a web page: the
// right; else the left); editing: the side it has.
const sideChoice = ref<'start' | 'end' | null>(props.editingId ? (props.side ?? 'start') : null)
const autoSide = computed<'start' | 'end'>(() => mode.value === 'item' && /^https?:\/\//i.test(filled.value[0] ?? '') ? 'end' : 'start')
// 0.8.0 (Guillaume): only a mixed favorite (folders and web pages) chooses its side; one of a single kind goes on its
// kind's side (folders left, web pages right), the choice shown greyed. Editing one keeps the side it has (it may have
// been dragged across the bar): no side is sent then.
const isWeb = (l: string) => /^https?:\/\//i.test(l)
const isMixed = computed(() => filled.value.some(isWeb) && filled.value.some(l => !isWeb(l)))
const sideFixed = computed(() => mode.value === 'item' && !isMixed.value)
const kindSide = computed<'start' | 'end'>(() => filled.value.length > 0 && filled.value.every(isWeb) ? 'end' : 'start')
const side = computed<'start' | 'end'>(() => sideFixed.value
  ? (props.editingId ? (props.side ?? kindSide.value) : kindSide.value)
  : (sideChoice.value ?? autoSide.value))
/** What goes with a save: the side, at the top level, unless it's fixed and the favorite keeps the one it has. */
const sideOpt = (parent: string | null | undefined): { side?: 'start' | 'end' } =>
  parent || (sideFixed.value && props.editingId) ? {} : { side: side.value }
const canSave = computed(() => !saving.value && (mode.value === 'item' ? filled.value.length > 0 : !!label.value.trim()))
const saveLabel = computed(() => props.editingId ? t('Save') : mode.value === 'folder' ? t('Create') : t('Add'))
/** NEW (0.9.0): "Already a favorite": one whole sentence (where it is, and these places / this place). */
const conflictText = computed(() => {
  const c = conflict.value
  if (!c) return ''
  const several = filled.value.length > 1
  if (c.folder) return several
    ? t('“{name}” in “{folder}” already opens these places.', { name: c.label, folder: c.folder })
    : t('“{name}” in “{folder}” already opens this place.', { name: c.label, folder: c.folder })
  return several
    ? t('“{name}” at the top level already opens these places.', { name: c.label })
    : t('“{name}” at the top level already opens this place.', { name: c.label })
})

onMounted(async () => {
  nextTick(() => firstInput.value?.focus())
  try {
    tree.value = await sdk?.getGlobalFavorites?.() ?? []
    const out: typeof folders.value = []
    const walk = (nodes: FavoriteTreeNode[], depth: number) => {
      for (const n of nodes) if (n.kind === 'folder') { out.push({ id: n.id, label: n.label, depth }); walk(n.children, depth + 1) }
    }
    walk(tree.value, 0)
    folders.value = out
  } catch (e) { console.error('[favorites] reading the folders failed:', e) }
})

/** The folder of favorites favorite <id> is in (null: the top level). CHANGED (0.9.0): a name, not words. */
function folderOf(id: string): string | null {
  let found: string | null = null
  const visit = (nodes: FavoriteTreeNode[], parent: string | null): boolean => {
    for (const n of nodes) {
      if (n.kind === 'item' && n.id === id) { found = parent; return true }
      if (n.kind === 'folder' && visit(n.children, n.label)) return true
    }
    return false
  }
  visit(tree.value, null)
  return found
}
function labelOf(id: string): string {
  const visit = (nodes: FavoriteTreeNode[]): string | null => {
    for (const n of nodes) {
      if (n.kind === 'item' && n.id === id) return n.label
      if (n.kind === 'folder') { const r = visit(n.children); if (r) return r }
    }
    return null
  }
  return visit(tree.value) ?? placeholder.value
}

function addRow() { if (locations.value.length < MAX_LOCATIONS) locations.value = [...locations.value, ''] }
function removeRow(i: number) {
  const next = locations.value.filter((_, j) => j !== i)
  locations.value = next.length ? next : ['']
}

let picking: AbortController | null = null
async function browse(i: number) {
  const ui = sdk?.ui?.()
  if (!ui?.pickFolder || picking) return
  const ctrl = new AbortController()
  picking = ctrl
  try {
    const chosen = await ui.pickFolder({ title: t('Folder for this favorite'), startIn: locations.value[i]?.trim() || undefined, acceptLabel: t('Use this folder'), signal: ctrl.signal })
    if (chosen && !ctrl.signal.aborted) {
      const next = locations.value.slice()
      next[i] = chosen
      locations.value = next
    }
  } finally { if (picking === ctrl) picking = null }
}

async function done() {
  await props.onSaved?.()
  picking?.abort()
  props.close?.()
}

async function run(task: () => Promise<void>) {
  saving.value = true
  error.value = null
  try { await task() }
  catch (e: any) { error.value = String(e?.message ?? e ?? t('Something went wrong.')) }
  finally { saving.value = false }
}

function save() {
  if (!canSave.value) return
  const parent = parentId.value || null
  void run(async () => {
    if (mode.value === 'folder') {
      await sdk!.addFolder!(label.value.trim(), parent ?? undefined, parent ? undefined : side.value)
      return done()
    }
    if (props.editingId) {
      try {
        await sdk!.updateFavorite!(props.editingId, { label: label.value.trim(), locations: filled.value, parentFolderId: parent, ...sideOpt(parent) })
      } catch (e: any) {
        if (e?.code !== 'E_DUPLICATE' || !e.existingId) throw e
        conflict.value = { id: e.existingId, label: e.existingLabel || labelOf(e.existingId), folder: folderOf(e.existingId) }
        return
      }
      return done()
    }
    const r = await sdk!.addFavorite!(filled.value, label.value.trim() || undefined, parent ?? undefined, parent ? undefined : sideOpt(parent))
    if (r.added) return done()
    conflict.value = { id: r.id, label: labelOf(r.id), folder: folderOf(r.id) }
  })
}

/** "Replace it": the existing favorite becomes this one (adding), or goes away (editing). */
function replaceExisting() {
  const c = conflict.value
  if (!c) return
  const parent = parentId.value || null
  void run(async () => {
    if (props.editingId) {
      await sdk!.removeFavorite!(c.id)
      await sdk!.updateFavorite!(props.editingId, { label: label.value.trim(), locations: filled.value, parentFolderId: parent })
    } else {
      await sdk!.updateFavorite!(c.id, { label: label.value.trim(), locations: filled.value, parentFolderId: parent })
    }
    return done()
  })
}

/** "Keep both": saved anyway, the user's choice. */
function keepBoth() {
  const parent = parentId.value || null
  void run(async () => {
    if (props.editingId) await sdk!.updateFavorite!(props.editingId, { label: label.value.trim(), locations: filled.value, parentFolderId: parent, ...sideOpt(parent) }, { allowDuplicate: true })
    else await sdk!.addFavorite!(filled.value, label.value.trim() || undefined, parent ?? undefined, { allowDuplicate: true, ...sideOpt(parent) })
    return done()
  })
}

function cancel() { picking?.abort(); props.close?.() }
</script>

<template>
  <form class="fd" @submit.prevent="save">
    <!-- 0.5.3 (2026-12-02): GEM Layer's tabs (role="tab": untagged, its look and states are GEM Layer's control skin) -->
    <div v-if="canSwitch && !editingId" class="fd-mode" role="tablist" :aria-label="t('What to add')">
      <button type="button" role="tab" :aria-selected="mode === 'item'" @click="mode = 'item'">★ {{ t('Favorite') }}</button>
      <button type="button" role="tab" :aria-selected="mode === 'folder'" @click="mode = 'folder'">📁 {{ t('Folder') }}</button>
    </div>

    <template v-if="!conflict">
      <div v-if="mode === 'item'" class="fd-field">
        <span class="fd-label">{{ locations.length > 1 ? t('Opens side by side') : t('Opens') }}</span>
        <div v-for="(_, i) in locations" :key="i" class="fd-row">
          <!-- 0.2.3 (GEM Layer 2026-10-29): the shell's path field: the path bar's predictions (Tab takes one), %APPDATA% and
               the like; it lists as this widget. No check line: hubs and sys: pages (home:, sys:settings) are valid here. -->
          <gem-path-input :ref="i === 0 ? ((el: any) => { firstInput = el as HTMLInputElement | null }) : undefined"
                          v-model="locations[i]"
                          class="fd-path"
                          kind="folder"
                          :placeholder="i === 0 ? t('C:\\Users\\you\\Downloads, https://example.com, home:') : t('Another folder or web address')" />
          <button type="button" class="fd-icon-btn" v-gem-tooltip="t('Choose a folder')" @click="browse(i)">…</button>
          <button v-if="locations.length > 1" type="button" class="fd-icon-btn" v-gem-tooltip="t('Remove this place')" @click="removeRow(i)">✕</button>
        </div>
        <button v-if="locations.length < MAX_LOCATIONS" type="button" class="fd-link" data-gem-control="link" v-gem-tooltip="t('A favorite opens up to 4 places side by side: folders and web pages, mixed if you like')" @click="addRow">＋ {{ t('A place side by side') }}</button>
      </div>

      <label class="fd-field">
        <span class="fd-label">{{ t('Name') }}</span>
        <input :ref="mode === 'folder' ? (el => { firstInput = el as HTMLInputElement | null }) : undefined" v-model="label" type="text" :placeholder="placeholder" />
      </label>

      <label class="fd-field">
        <span class="fd-label">{{ t('In') }}</span>
        <select v-model="parentId">
          <option value="">{{ t('Favorites (top level)') }}</option>
          <option v-for="f in folders" :key="f.id" :value="f.id">{{ '\u00a0\u00a0\u00a0'.repeat(f.depth + 1) + f.label }}</option>
        </select>
      </label>

      <!-- NEW (0.6.0, web favorites): the side of the bar (top level only) -->
      <div v-if="!parentId" class="fd-field">
        <span class="fd-label">{{ t('On the bar') }}</span>
        <div class="fd-side" role="radiogroup" :aria-label="t('Side of the bar')">
          <label :class="{ 'is-disabled': sideFixed }"><input type="radio" name="fd-side" value="start" :checked="side === 'start'" :disabled="sideFixed" @change="sideChoice = 'start'" /> {{ t('Left side') }}</label>
          <label :class="{ 'is-disabled': sideFixed }"><input type="radio" name="fd-side" value="end" :checked="side === 'end'" :disabled="sideFixed" @change="sideChoice = 'end'" /> {{ t('Right side') }}</label>
        </div>
        <span v-if="sideFixed" class="fd-muted">{{ props.editingId ? t('It stays where it is: drag it across the bar to move it.') : kindSide === 'end' ? t('Web pages go on the right side.') : t('Folders go on the left side.') }}</span>
        <span v-else-if="!sideChoice" class="fd-muted">{{ mode === 'folder' ? t('Folders of favorites start on the left.') : t('Set by its first place: choose one to keep it.') }}</span>
      </div>

      <p v-if="error" class="fd-error" data-gem-skin="note.error" role="alert">{{ error }}</p>

      <div class="fd-buttons">
        <button type="button" @click="cancel">{{ t('Cancel') }}</button>
        <button type="submit" data-gem-control="button-primary" :disabled="!canSave">{{ saveLabel }}</button>
      </div>
    </template>

    <template v-else>
      <div class="fd-conflict" data-gem-skin="note.conflict" role="alert">
        <strong>{{ t('Already a favorite') }}</strong>
        <p>{{ conflictText }}</p>
        <p class="fd-muted">{{ editingId ? t('Remove that one, or keep both?') : t('Replace it with this one, or keep both?') }}</p>
      </div>
      <p v-if="error" class="fd-error" data-gem-skin="note.error" role="alert">{{ error }}</p>
      <div class="fd-buttons">
        <button type="button" :disabled="saving" @click="conflict = null">{{ t('Back') }}</button>
        <span class="fd-spacer" />
        <button type="button" :disabled="saving" v-gem-tooltip="t('Two favorites will open the same place')" @click="keepBoth">{{ t('Keep both') }}</button>
        <button type="button" data-gem-control="button-primary" :disabled="saving" v-gem-tooltip="editingId ? t('“{name}” is removed', { name: conflict.label }) : t('“{name}” takes this name and place', { name: conflict.label })" @click="replaceExisting">{{ editingId ? t('Remove the other') : t('Replace it') }}</button>
      </div>
    </template>
  </form>
</template>

<style scoped>
/* In line with the host's panels (message boxes, the menu editor's panels): the host draws the frame and title.
   0.5.3 (2026-12-02, GEM Layer's conversion standard): its buttons, field, list, tabs and link are GEM Layer's controls
   (their look, states and focus ring: GEM Layer's control skin), its messages the skin's note slots; here structure,
   and its text in Favorites' colours (the popover wears its skin) */
.fd {
  --fd-muted: color-mix(in oklab, var(--my-text) 60%, transparent);
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 400px;
  max-width: 100%;
  padding: 8px 12px 6px;
  box-sizing: border-box;
  color: var(--my-text);
  font: 13px/1.4 "Segoe UI", system-ui, sans-serif;
}
.fd button, .fd input, .fd select { font: inherit; }
.fd-mode {
  display: flex;
  align-self: flex-start;
  gap: 2px;
}
.fd-mode button {
  padding: 3px 12px;
  cursor: pointer;
}
.fd-field { display: flex; flex-direction: column; gap: 4px; }
.fd-label { font-size: 12px; color: var(--fd-muted); }
.fd-row { display: flex; gap: 4px; }
.fd-row input { flex: 1; width: auto; }
/* 0.2.3: the shell's path field (0.5.3: in its own look, GEM Layer's) */
.fd-path {
  flex: 1;
  --gpi-pad: 5px 8px;
  --gpi-font-size: inherit;
  --gpi-fg: inherit;
}
.fd input, .fd select {
  width: 100%;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  box-sizing: border-box;
}
.fd-icon-btn {
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  cursor: pointer;
}
.fd-link {
  align-self: flex-start;
  padding: 2px 0;
  font-size: 12px;
  cursor: pointer;
}
.fd-error { margin: 0; font-size: 12px; }
.fd-conflict {
  padding: 10px 12px;
}
.fd-conflict p { margin: 4px 0 0; }
.fd-muted { color: var(--fd-muted); font-size: 12px; }
.fd-side { display: flex; gap: 16px; }
.fd-side label { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
/* 0.8.0: the radios at the text's size (the form's input rule made them field-sized) */
.fd-side input[type="radio"] {
  flex: none;
  width: 1em;
  height: 1em;
  min-width: 0;
  margin: 0;
  padding: 0;
  accent-color: var(--accent, currentColor);
}
.fd-side label.is-disabled { opacity: 0.55; }
.fd-buttons { display: flex; justify-content: flex-end; gap: 8px; padding-top: 2px; }
.fd-spacer { flex: 1; }
.fd-buttons button {
  min-width: 76px;
  height: 30px;
  padding: 0 14px;
  cursor: pointer;
}
.fd-buttons button:disabled { cursor: default; }
</style>
