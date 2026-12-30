<script setup lang="ts">
// widgets/items/ItemsTypesPanel.vue
//
// "Edit types…" (Filter ▸ Type ▸): the Filter menu's types. Built-in ones can be hidden; your own
// are made from a name and extensions, edited in place, deleted. Extensions are tags, as in Power
// Rename's extension filter (2026-10-27, 0.7.1): type one and Enter, Space or a comma makes it a tag,
// × removes one, Backspace in an empty field removes the last. "In this folder" offers the
// extensions of the files on screen as chips.
// Opened with ui.openPopover, placement 'center' (0.7.2: the host draws the frame and the title bar,
// "Items — File types", and scrolls it). It only reports the new registry (onChange): Widget.vue
// saves it (the 'file-types' document, for the whole widget) and gives this panel all its props again.
import { ref, computed, inject } from 'vue'
import type { WidgetSdk } from 'gem/widgets'
import { filesWords } from './words'
const { t } = filesWords(inject<WidgetSdk>('widgetSdk'))   // NEW (0.28.0): its words in GEM Layer's language
import { customTypeId, GROUP_IDS, parseExtensions, TYPE_GROUPS, type TypeRegistry } from './quickFilter'

const props = defineProps<{
  registry: TypeRegistry
  onChange: (registry: TypeRegistry) => void
  close: () => void
  /** Extensions (no dot) of the files on screen, most common first. */
  suggestions?: string[]
}>()

const MAX_TYPES = 50
const MAX_EXTS = 64
const BUILT_IN_SHOWN = 8

// ── A new type ───────────────────────────────────────────────────────────────
const name = ref('')
const newExts = ref<string[]>([])
const draft = ref('')
const draftBad = ref(false)
const nameTaken = computed(() => {
  const wanted = name.value.trim().toLowerCase()
  return !!wanted && [...GROUP_IDS.map(id => TYPE_GROUPS[id].label), ...props.registry.custom.map(c => c.label)].some(label => label.toLowerCase() === wanted)
})
const canAdd = computed(() => !!name.value.trim() && newExts.value.length > 0 && !nameTaken.value && props.registry.custom.length < MAX_TYPES)
const offered = computed(() => (props.suggestions ?? []).filter(ext => !newExts.value.includes(ext)).slice(0, 12))

/** The field's text as tags (several at once when pasted: "jpg, png webp"). */
function commitDraft(into: string[], text: string): { exts: string[]; bad: boolean } {
  const trimmed = text.trim()
  if (!trimmed) return { exts: into, bad: false }
  const found = parseExtensions(trimmed)
  const exts = [...into, ...found.filter(ext => !into.includes(ext))].slice(0, MAX_EXTS)
  return { exts, bad: found.length === 0 }
}

function onDraftKey(ev: KeyboardEvent) {
  if (ev.key === 'Enter' || ev.key === ' ' || ev.key === ',' || ev.key === ';') {
    ev.preventDefault()
    if (ev.key === 'Enter' && !draft.value.trim() && canAdd.value) { add(); return }
    takeDraft()
  } else if (ev.key === 'Backspace' && !draft.value && newExts.value.length) {
    newExts.value = newExts.value.slice(0, -1)
  }
}
function takeDraft() {
  const r = commitDraft(newExts.value, draft.value)
  newExts.value = r.exts
  draftBad.value = r.bad
  if (!r.bad) draft.value = ''
}
function offer(ext: string) {
  if (!newExts.value.includes(ext)) newExts.value = [...newExts.value, ext].slice(0, MAX_EXTS)
}

function add() {
  takeDraft()
  if (draftBad.value || !canAdd.value) return   // what's left in the field isn't an extension: stays red
  const label = name.value.trim().slice(0, 40)
  props.onChange({ ...props.registry, custom: [...props.registry.custom, { id: customTypeId(label, props.registry), label, exts: newExts.value }] })
  name.value = ''
  newExts.value = []
  draft.value = ''
}

// ── Your types, edited in place ─────────────────────────────────────────────
const typeDrafts = ref<Record<string, string>>({})
const typeBad = ref<Record<string, boolean>>({})
function setTypeExts(id: string, exts: string[]) {
  if (!exts.length) return   // a type keeps at least one extension (delete the type instead)
  props.onChange({ ...props.registry, custom: props.registry.custom.map(c => c.id === id ? { ...c, exts } : c) })
}
function onTypeDraftKey(ev: KeyboardEvent, id: string, exts: string[]) {
  if (ev.key === 'Enter' || ev.key === ' ' || ev.key === ',' || ev.key === ';') {
    ev.preventDefault()
    takeTypeDraft(id, exts)
  } else if (ev.key === 'Backspace' && !typeDrafts.value[id] && exts.length > 1) {
    setTypeExts(id, exts.slice(0, -1))
  }
}
function takeTypeDraft(id: string, exts: string[]) {
  const r = commitDraft(exts, typeDrafts.value[id] ?? '')
  if (r.exts.length !== exts.length) setTypeExts(id, r.exts)
  typeBad.value = { ...typeBad.value, [id]: r.bad }
  if (!r.bad) typeDrafts.value = { ...typeDrafts.value, [id]: '' }
}
function onTypeDraftInput(id: string, value: string) {
  typeDrafts.value = { ...typeDrafts.value, [id]: value }
  if (typeBad.value[id]) typeBad.value = { ...typeBad.value, [id]: false }
}
function remove(id: string) {
  props.onChange({ ...props.registry, custom: props.registry.custom.filter(c => c.id !== id) })
}

// ── Built-in types ───────────────────────────────────────────────────────────
const openBuiltIn = ref<string | null>(null)
function toggleBuiltIn(id: (typeof GROUP_IDS)[number]) {
  const hidden = props.registry.hidden.includes(id) ? props.registry.hidden.filter(h => h !== id) : [...props.registry.hidden, id]
  props.onChange({ ...props.registry, hidden })
}
const builtInExts = (id: (typeof GROUP_IDS)[number]) => openBuiltIn.value === id ? TYPE_GROUPS[id].exts : TYPE_GROUPS[id].exts.slice(0, BUILT_IN_SHOWN)
const moreOf = (id: (typeof GROUP_IDS)[number]) => TYPE_GROUPS[id].exts.length - BUILT_IN_SHOWN
</script>

<template>
  <div class="itp" role="dialog" :aria-label="t('File types')" @keydown.escape.stop="close()">
    <p class="itp-intro">{{ t('The types the Filter menu’s Type list offers.') }}</p>

    <section>
      <h3 data-gem-skin="heading">{{ t('Built in') }} <span>{{ t('untick to hide from the menu') }}</span></h3>
      <div v-for="id in GROUP_IDS" :key="id" class="itp-type" data-gem-skin="type-card" :data-gem-state="registry.hidden.includes(id) ? 'off' : undefined">
        <label class="itp-type-head">
          <input type="checkbox" :checked="!registry.hidden.includes(id)" @change="toggleBuiltIn(id)" />
          <span class="itp-name" data-gem-skin="type-name">{{ t(TYPE_GROUPS[id].label) }}</span>
        </label>
        <div class="itp-tags">
          <span v-for="ext in builtInExts(id)" :key="ext" class="itp-tag" data-gem-skin="tag" data-gem-state="fixed">.{{ ext }}</span>
          <button v-if="moreOf(id) > 0" type="button" class="itp-more" data-gem-skin="quiet-button" @click="openBuiltIn = openBuiltIn === id ? null : id">
            {{ openBuiltIn === id ? t('less') : `+${moreOf(id)}` }}
          </button>
        </div>
      </div>
    </section>

    <section>
      <h3 data-gem-skin="heading">{{ t('Yours') }}</h3>
      <p v-if="!registry.custom.length" class="itp-empty">{{ t('None yet: make one below.') }}</p>
      <div v-for="type in registry.custom" :key="type.id" class="itp-type" data-gem-skin="type-card">
        <div class="itp-type-head">
          <span class="itp-name" data-gem-skin="type-name">{{ type.label }}</span>
          <button type="button" class="itp-delete" data-gem-skin="quiet-button.delete" :aria-label="t('Delete {name}', { name: type.label })" :title="t('Delete this type')" @click="remove(type.id)">{{ t('Delete') }}</button>
        </div>
        <div class="itp-field" data-gem-skin="tag-field" :data-gem-state="typeBad[type.id] ? 'bad' : undefined">
          <span v-for="(ext, i) in type.exts" :key="ext" class="itp-tag" data-gem-skin="tag">
            .{{ ext }}
            <button type="button" class="itp-tag-x" data-gem-skin="tag-remove" :disabled="type.exts.length === 1"
                    :title="type.exts.length === 1 ? t('A type keeps one extension at least') : t('Remove')"
                    :aria-label="t('Remove .{ext}', { ext })" @click="setTypeExts(type.id, type.exts.filter((_, j) => j !== i))">×</button>
          </span>
          <input class="itp-tag-input" data-gem-skin="tag-input" type="text" :placeholder="t('add…')" :aria-label="t('Add an extension to {name}', { name: type.label })"
                 :value="typeDrafts[type.id] ?? ''"
                 @input="onTypeDraftInput(type.id, ($event.target as HTMLInputElement).value)"
                 @keydown="onTypeDraftKey($event, type.id, type.exts)"
                 @blur="takeTypeDraft(type.id, type.exts)" />
        </div>
        <small v-if="typeBad[type.id]" class="itp-error">{{ t('Not an extension: letters and digits, like mkv or .mp4.') }}</small>
      </div>
    </section>

    <form class="itp-add" @submit.prevent="add">
      <h3 data-gem-skin="heading">{{ t('New type') }}</h3>
      <input v-model="name" class="itp-text" type="text" maxlength="40" :placeholder="t('Name (e.g. Raw photos)')" :aria-label="t('Name of the new type')" />
      <div class="itp-field" data-gem-skin="tag-field" :data-gem-state="draftBad ? 'bad' : undefined" @click="($event.currentTarget as HTMLElement).querySelector('input')?.focus()">
        <span v-for="(ext, i) in newExts" :key="ext" class="itp-tag" data-gem-skin="tag">
          .{{ ext }}
          <button type="button" class="itp-tag-x" data-gem-skin="tag-remove" :aria-label="t('Remove .{ext}', { ext })" @click.stop="newExts = newExts.filter((_, j) => j !== i)">×</button>
        </span>
        <input v-model="draft" class="itp-tag-input" data-gem-skin="tag-input" type="text" :placeholder="newExts.length ? t('more…') : '.cr2  .nef  .arw'"
               :aria-label="t('Extensions: Enter, Space or a comma after each')" @keydown="onDraftKey" @blur="takeDraft"
               @input="draftBad = false" />
      </div>
      <div v-if="offered.length" class="itp-offer">
        <span class="itp-offer-label">{{ t('In this folder') }}</span>
        <button v-for="ext in offered" :key="ext" type="button" class="itp-chip" data-gem-skin="offer-chip" :title="t('Add .{ext}', { ext })" @click="offer(ext)">+ .{{ ext }}</button>
      </div>
      <small v-if="nameTaken" class="itp-error">{{ t('A type has that name already.') }}</small>
      <small v-else-if="draftBad" class="itp-error">{{ t('Not an extension: letters and digits, like mkv or .mp4.') }}</small>
      <small v-else-if="registry.custom.length >= MAX_TYPES" class="itp-error">{{ t('That’s {max} types: delete one first.', { max: MAX_TYPES }) }}</small>
      <small v-else class="itp-hint">{{ t('Enter, Space or a comma after each extension.') }}</small>
      <div class="itp-actions">
        <button type="button" @click="close()">{{ t('Done') }}</button>
        <button type="submit" class="primary" data-gem-control="button-primary" :disabled="!canAdd">{{ t('Add type') }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
/* 0.19.1 (2026-12-13): the cards, tags, tag fields and suggestions are GEM Files' slots (type-card, type-name, tag,
   tag-field, tag-remove, tag-input, offer-chip, quiet-button; Widget.vue's <style skin>), the checkboxes, name field and
   buttons GEM Layer's controls, the colours the skin's (the tags were a fixed blue for a dark theme: now the accent).
   Here: the structure. */
.itp {
  display: flex; flex-direction: column; gap: 12px;
  padding: 4px 12px 8px; box-sizing: border-box;
  color: var(--my-text); font-size: var(--local-font-sm, 12px);
}
.itp-intro, .itp-empty, .itp-hint { color: var(--my-muted); font-size: 11px; }
.itp-intro, .itp-empty { margin: 0; }
.itp h3 { display: flex; align-items: baseline; gap: 8px; margin: 0 0 6px; font-size: 10px; }
.itp h3 span { color: var(--my-muted); font-size: 10px; font-weight: 400; letter-spacing: 0; text-transform: none; }
.itp section { display: flex; flex-direction: column; gap: 6px; }

.itp-type { display: flex; flex-direction: column; gap: 4px; padding: 6px 8px; }
.itp-type-head { display: flex; align-items: center; gap: 7px; min-height: 20px; }
label.itp-type-head { cursor: pointer; }
.itp-type-head input { margin: 0; }
.itp-name { flex: 1 1 auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.itp-tags, .itp-field { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.itp-field { min-height: 28px; padding: 3px 6px; cursor: text; box-sizing: border-box; }

.itp-tag { display: inline-flex; align-items: center; gap: 3px; padding: 1px 5px; font-family: Consolas, 'Cascadia Mono', monospace; font-size: 11px; line-height: 16px; }
.itp-tag-x { border: 0; background: transparent; color: inherit; padding: 0; font-size: 11px; line-height: 1; cursor: pointer; }
.itp-tag-x:disabled { cursor: default; }
.itp-tag-input { border: 0; outline: 0; background: none; color: inherit; flex: 1 0 60px; min-width: 60px; font-family: Consolas, 'Cascadia Mono', monospace; font-size: 11px; }

.itp-more { border: 0; background: transparent; color: inherit; padding: 0 4px; font-size: 11px; cursor: pointer; }
.itp-delete { border: 0; background: transparent; color: inherit; padding: 1px 7px; font: inherit; font-size: 11px; cursor: pointer; }

.itp-add { display: flex; flex-direction: column; gap: 6px; padding-top: 10px; border-top: 1px solid var(--my-line); }
.itp-text { padding: 5px 8px; font: inherit; }
.itp-offer { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.itp-offer-label { margin-right: 2px; color: var(--my-muted); font-size: 11px; }
.itp-chip { border: 0; background: transparent; color: inherit; padding: 1px 6px; font-family: Consolas, 'Cascadia Mono', monospace; font-size: 11px; line-height: 16px; cursor: pointer; }
.itp-error { color: var(--my-danger); font-size: 11px; }
.itp-actions { display: flex; justify-content: flex-end; gap: 6px; padding-top: 2px; }
.itp-actions button { padding: 5px 12px; font: inherit; }
</style>
