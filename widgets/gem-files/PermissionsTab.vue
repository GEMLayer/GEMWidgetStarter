<script setup lang="ts">
// widgets/items/PermissionsTab.vue
//
// NEW (0.13.0, GEM Layer 2026-11-05, H4c-3; claude/permissions-design.md): the Properties window's Permissions tab,
// drawing the draft PropertiesWindow.vue keeps (permissionsDraft.ts): GEM Layer's footer saves it with the rest.
// The same look on Windows and Linux: "Your access", the owner, then who may use it with five words (No access,
// Read, Read & run, Read & write, Full control); what only one OS has sits under Advanced (Windows: denied rows,
// inheritance from the folder, where a folder's row applies; Linux: the mode as digits, UNTESTED).
// Inherited rows are shown, never edited here (they are its folder's: change them there).
// 0.13.1 (H4c-4), so the window needs no scrollbar: People and Advanced are two views (never stacked); the picker
// takes the tab's place while open; long lists scroll inside themselves (about 6 rows). Closing the picker gives
// the focus back to the tab (Escape again closes the window). A part the OS refused at Save (the owner) shows why,
// with its own Undo.
// 0.13.2 (H4c-5): People lists allowed rows and "No access" rows (Windows writes "No access" as a row denying
// everything: infoNote says so when it happens); Advanced → Denied lists the partly denied rows. An inherited row
// this item's "No access" overrules is struck through.
// 0.14.0 (H4c-6): ONE LINE PER PERSON (the draft's `lines`, from GEM Layer's `people`): their real access, where it
// comes from (its folder / here / lowered here / No access here), every line editable (the folder's too: GEM Layer
// writes the rows it takes); × puts their access back to the folder's. "Add or edit…": someone already listed is
// focused and flashed. Older GEM Layer (no `people`): the rows, read-only.
import { computed, ref, watch, nextTick, inject } from 'vue'
import type { PermissionLevel, FsPrincipal, WidgetSdk } from 'gem/widgets'
import { filesWords } from './words'
// i18n: words (label, hint)   NEW (0.28.1): the Special level's label and hint below, said where shown (t)
import { LEVELS, LEVEL_WORDS, APPLIES_TO, type PermissionsDraft, type PermRow } from './permissionsDraft'
import PrincipalPicker from './PrincipalPicker.vue'

const props = defineProps<{ d: PermissionsDraft; isDir: boolean }>()
// NEW (0.28.1): its words in GEM Layer's language; a level said (LEVEL_WORDS keep the English)
const { t } = filesWords(inject<WidgetSdk>('widgetSdk'))
const lw = (level: PermissionLevel) => t(LEVEL_WORDS[level])
const {
  perms, loadError, loading, busy, checking, editNote, infoNote, failedPart, rev, view, canEdit, features,
  allowRows, denyRows, deniedRows, inheritedDenied, hasPeople, lines, focusId, inherited,
  owner, inherit, mode, modeDirty, modeValid, picker,
  openPicker, setLevel, setPerson, resetPerson, setAppliesTo, removeRow, setInherit, commitMode, undoOwner,
} = props.d

// 0.14.0: the line the picker found takes the focus (after the picker's own focus return), flashed a moment
const flashId = ref<string | null>(null)
watch(focusId, id => {
  if (!id) return
  void nextTick(() => {
    const el = root.value?.querySelector<HTMLElement>(`[data-pid="${CSS.escape(id)}"]`)
    el?.scrollIntoView({ block: 'nearest' })
    el?.focus({ preventScroll: true })
    flashId.value = id
    setTimeout(() => { if (flashId.value === id) flashId.value = null }, 1500)
    focusId.value = null
  })
})
const PERSON_LEVELS = LEVELS
function onPerson(who: FsPrincipal, ev: Event): void {
  void setPerson(who, (ev.target as HTMLSelectElement).value as PermissionLevel)
}

const root = ref<HTMLElement | null>(null)
// The picker closed (picked, Cancel, Escape): the focus comes back here, so the next Escape reaches the window
watch(picker, (now, before) => {
  if (before && !now) void nextTick(() => root.value?.focus({ preventScroll: true }))
})

/** Partly denied rows (Advanced); "No access" rows are under People. */
const anyDeny = computed(() => deniedRows.value.length > 0 || inheritedDenied.value.length > 0)
/** The rows follow a typed mode once it changed (Linux): one or the other is sent. */
const rowsLocked = computed(() => busy.value || checking.value || modeDirty.value)
const locked = computed(() => busy.value || checking.value)
const showAdvanced = computed(() => !!features.value && (features.value.deny || features.value.inheritance || features.value.unixBits))
const inheritShown = computed(() => inherit.value ?? perms.value?.inherits ?? false)
// Advanced isn't offered on this drive: People
watch(showAdvanced, on => { if (!on) view.value = 'people' })

function showView(v: 'people' | 'advanced'): void {
  view.value = v
}

function levelsFor(row: PermRow): { id: PermissionLevel; label: string; hint: string }[] {
  return row.orig === 'special' ? [...LEVELS, { id: 'special', label: 'Special', hint: 'A mix of rights none of the words say: kept as it is' }] : LEVELS   // said where shown (t)
}
function onLevel(row: PermRow, ev: Event): void {
  void setLevel(row, (ev.target as HTMLSelectElement).value as PermissionLevel)
}
function onApplies(row: PermRow, ev: Event): void {
  void setAppliesTo(row, (ev.target as HTMLSelectElement).value)
}
function appliesWord(id: string): string {
  return t(APPLIES_TO.find(a => a.id === id)?.label ?? 'Custom')
}
function onInherit(ev: Event): void {
  void setInherit((ev.target as HTMLInputElement).checked)
}

const readOnlyWhy = computed(() => {
  if (!perms.value?.features.supported) return null
  if (!canEdit.value) return t('This widget may only read them (GEM Layer too old, or no Permissions capability).')
  return null
})
</script>

<template>
  <section ref="root" class="ipt" tabindex="-1">
    <p v-if="loading && !perms" class="ipw-note">{{ t('Reading…') }}</p>
    <p v-else-if="loadError" class="ipw-error">{{ loadError }}</p>
    <p v-else-if="perms && !perms.features.supported" class="ipw-note">{{ t('This drive doesn’t keep permissions (everyone who can use the drive can use its files).') }}</p>

    <!-- The picker takes the tab's place while open -->
    <PrincipalPicker v-else-if="perms && picker" :d="d" />

    <template v-else-if="perms">
      <div v-if="showAdvanced" class="ipt-views" role="tablist" :aria-label="t('Permissions views')">
        <button type="button" role="tab" class="ipt-view" :aria-selected="view === 'people'" @click="showView('people')">{{ t('People') }}</button>
        <button type="button" role="tab" class="ipt-view" :aria-selected="view === 'advanced'" @click="showView('advanced')">
          {{ t('Advanced') }}<span v-if="anyDeny || modeDirty" class="ipt-dot" aria-hidden="true">•</span>
        </button>
      </div>

      <!-- ── People ─────────────────────────────────────────────────────── -->
      <template v-if="view === 'people'">
        <dl class="ipw-rows">
          <dt>{{ t('Your access') }}</dt>
          <dd class="ipw-strong">{{ perms.yourAccess ? lw(perms.yourAccess) : t('Not known') }}</dd>
          <dt>{{ t('Owner') }}</dt>
          <dd class="ipt-line">
            <span v-if="owner" class="ipt-changed" :title="owner.id">{{ owner.name }} <span class="ipw-muted">{{ t('(was {name})', { name: perms.owner?.name ?? t('unknown') }) }}</span></span>
            <span v-else :title="perms.owner?.id ?? ''">{{ perms.owner?.name ?? t('Unknown') }}</span>
            <button v-if="canEdit && features?.changeOwner" type="button" class="ipw-btn" :disabled="locked" @click="openPicker('owner')">{{ t('Change…') }}</button>
          </dd>
          <template v-if="perms.group"><dt>{{ t('Group') }}</dt><dd>{{ perms.group.name }}</dd></template>
        </dl>
        <p v-if="failedPart === 'owner' && owner" class="ipw-error ipt-line">
          <span>{{ t('Windows doesn’t let {name} own it here (administrator rights were not used).', { name: owner.name }) }}</span>
          <button type="button" class="ipw-btn" @click="undoOwner">{{ t('Undo') }}</button>
        </p>

        <h3 data-gem-skin="heading">{{ t('Who may use it') }}</h3>
        <div class="ipt-list">
          <table class="ipw-acl ipt-acl">
            <tbody v-if="hasPeople">
              <tr v-for="l in lines" :key="`${l.who.id}:${rev}`"
                  :class="{ deny: l.level === 'none', 'ipt-changed-row': l.changed, 'ipt-flash': flashId === l.who.id, 'ipt-removed': l.removed }">
                <td :title="l.who.id">
                  {{ l.who.name }}
                  <span v-if="l.source" class="ipt-src">{{ l.source }}</span>
                </td>
                <td class="ipt-level">
                  <select v-if="canEdit && !l.removed" :value="l.level" :data-pid="l.who.id" :disabled="rowsLocked" @change="onPerson(l.who, $event)">
                    <option v-for="lv in PERSON_LEVELS" :key="lv.id" :value="lv.id" :title="t(lv.hint)">{{ t(lv.label) }}</option>
                    <option v-if="l.level === 'special'" value="special" disabled>{{ t('Special (kept until changed)') }}</option>
                  </select>
                  <span v-else>{{ lw(l.level) }}</span>
                </td>
                <td class="ipt-x">
                  <button v-if="canEdit && l.removable" type="button" class="ipt-del" data-gem-skin="remove-button" :disabled="rowsLocked"
                          :title="l.fromFolder ? t('Back to what its folder gives {name} ({level})', { name: l.who.name, level: lw(l.fromFolder) }) : t('Remove {name}', { name: l.who.name })"
                          @click="resetPerson(l.who)">×</button>
                </td>
              </tr>
              <tr v-if="!lines.length"><td colspan="3" class="ipw-muted">{{ t('No one.') }}</td></tr>
            </tbody>
            <!-- Older GEM Layer (no one-line-per-person model): the rows, read-only -->
            <tbody v-else>
              <tr v-for="r in allowRows" :key="r.key"><td :title="r.who.id">{{ r.who.name }}</td><td>{{ lw(r.level) }}</td><td></td></tr>
              <tr v-for="(e, i) in inherited.filter(x => !x.deny)" :key="`i${i}`" class="ipt-inh">
                <td :title="e.who.id">{{ e.who.name }}</td><td>{{ lw(e.level) }}</td><td class="ipw-muted">{{ t('inherited') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="canEdit && hasPeople && features?.addPrincipals" class="ipt-bar">
          <button type="button" class="ipw-btn" :disabled="rowsLocked" @click="openPicker('allow')">{{ t('Add or edit a person or group…') }}</button>
        </div>
        <p v-if="!hasPeople && canEdit" class="ipw-muted">{{ t('Editing who may use it needs a newer GEM Layer.') }}</p>
        <p v-if="anyDeny" class="ipw-note">{{ t('Some access is denied:') }} <button type="button" class="ipt-link" data-gem-control="link" @click="showView('advanced')">{{ t('see Advanced') }}</button></p>
        <p v-if="modeDirty" class="ipw-note">{{ t('The mode typed under Advanced is saved instead of these rows.') }}</p>
        <p v-if="infoNote" class="ipt-info">{{ infoNote }}</p>
      </template>

      <!-- ── Advanced ───────────────────────────────────────────────────── -->
      <template v-else>
        <label v-if="features?.inheritance" class="ipw-check" :title="t('Off: the folder’s rows are copied here and no longer follow the folder')">
          <input :key="rev" type="checkbox" :checked="inheritShown" :disabled="!canEdit || locked" @change="onInherit" />
          {{ t('Include the permissions of its folder') }}
        </label>

        <template v-if="features?.deny">
          <h4 data-gem-skin="subheading">{{ t('Partly denied') }} <span class="ipw-muted">{{ t('(a denied right wins; “No access” is under People)') }}</span></h4>
          <div class="ipt-list ipt-list--short">
            <table class="ipw-acl ipt-acl">
              <tbody>
                <tr v-for="r in deniedRows" :key="r.key" class="deny">
                  <td :title="r.who.id">{{ r.who.name }}</td>
                  <td class="ipt-level">
                    <select v-if="canEdit" :value="r.level" :disabled="rowsLocked" @change="onLevel(r, $event)">
                      <option v-for="l in levelsFor(r).filter(x => x.id !== 'none' && x.id !== 'full')" :key="l.id" :value="l.id" :title="t(l.hint)">{{ t(l.label) }}</option>
                    </select>
                    <span v-else>{{ lw(r.level) }}</span>
                  </td>
                  <td class="ipt-x">
                    <button v-if="canEdit" type="button" class="ipt-del" data-gem-skin="remove-button" :disabled="rowsLocked" :title="t('Remove {name}', { name: r.who.name })" @click="removeRow(r)">×</button>
                  </td>
                </tr>
                <tr v-for="(e, i) in inheritedDenied" :key="`d${i}`" class="deny ipt-inh">
                  <td :title="e.who.id">{{ e.who.name }}</td>
                  <td>{{ lw(e.level) }}</td>
                  <td class="ipw-muted">{{ t('inherited') }}</td>
                </tr>
                <tr v-if="!anyDeny"><td colspan="3" class="ipw-muted">{{ t('No one is denied.') }}</td></tr>
              </tbody>
            </table>
          </div>
          <div v-if="canEdit" class="ipt-bar">
            <button type="button" class="ipw-btn" :disabled="rowsLocked" @click="openPicker('deny')">{{ t('Deny a person or group…') }}</button>
          </div>
        </template>

        <template v-if="isDir && features?.inheritance && (allowRows.length || denyRows.length)">
          <h4 data-gem-skin="subheading">{{ t('Where each row applies') }}</h4>
          <div v-if="canEdit" class="ipt-list ipt-list--short">
            <dl class="ipw-rows">
              <template v-for="r in [...allowRows, ...denyRows]" :key="`a${r.key}`">
                <dt :title="r.who.id">{{ r.deny ? (r.level === 'full' ? t('No access: {name}', { name: r.who.name }) : t('Denied: {name}', { name: r.who.name })) : r.who.name }}</dt>
                <dd>
                  <select :value="r.appliesTo" :disabled="rowsLocked" @change="onApplies(r, $event)">
                    <option v-for="a in APPLIES_TO" :key="a.id" :value="a.id">{{ t(a.label) }}</option>
                    <option v-if="r.appliesTo === 'custom'" value="custom">{{ t('Custom (kept as it is)') }}</option>
                  </select>
                </dd>
              </template>
            </dl>
          </div>
          <p v-else class="ipw-muted">
            {{ [...allowRows, ...denyRows].map(r => t('{name}: {where}', { name: r.who.name, where: appliesWord(r.appliesTo) })).join('; ') }}
          </p>
        </template>

        <!-- Linux (UNTESTED until the Linux port): the whole mode as digits, e.g. 0755 -->
        <label v-if="features?.unixBits" class="ipt-mode">
          <span>{{ t('Mode') }}</span>
          <input v-model="mode" type="text" inputmode="numeric" maxlength="4" spellcheck="false" :disabled="!canEdit || locked" placeholder="0755"
                 @change="commitMode" />
          <span v-if="modeDirty && !modeValid" class="ipw-error">{{ t('3 or 4 digits from 0 to 7') }}</span>
        </label>
      </template>

      <p v-if="checking" class="ipw-muted">{{ t('Waiting for your answer…') }}</p>
      <p v-if="editNote" class="ipw-error">{{ editNote }}</p>
      <p v-if="readOnlyWhy" class="ipw-muted">{{ readOnlyWhy }}</p>
    </template>
  </section>
</template>

<style scoped>
/* 0.19.1 (2026-12-13): the skin's colours (var(--my-…)). Its buttons, selects, checkboxes, fields and the People /
   Advanced tabs are GEM Layer's controls; the headings, the rows' × and the link are GEM Files' slots or GEM Layer's
   link (Widget.vue's <style skin>). Here: the structure. */
.ipt { display: flex; flex-direction: column; gap: 6px; outline: none; }
.ipt h3 { margin: 4px 0 0; font-size: 10px; }
.ipt h4 { margin: 6px 0 0; font-size: 11px; }
.ipt h4 .ipw-muted { font-weight: 400; }
.ipt p { margin: 0; }
.ipw-note, .ipw-muted { color: var(--my-muted); font-size: 11px; }
.ipw-error { color: var(--my-danger); font-size: 11px; }
.ipw-strong { font-weight: 600; }
.ipw-rows { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 12px; margin: 0; align-items: center; }
.ipw-rows dt { color: var(--my-muted); max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ipw-rows dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.ipt-line { display: flex; align-items: center; gap: 6px; }
.ipt-changed { font-weight: 600; }
/* People / Advanced: GEM Layer's tabs */
.ipt-views { display: inline-flex; align-self: flex-start; gap: 2px; }
.ipt-view { padding: 2px 10px; font-size: 11px; }
.ipt-dot { margin-left: 4px; color: var(--my-danger); }
/* Lists scroll inside themselves: the window doesn't */
.ipt-list { max-height: 140px; overflow-y: auto; scrollbar-width: thin; }
.ipt-list--short { max-height: 104px; }
.ipw-acl { width: 100%; border-collapse: collapse; font-size: 11px; }
.ipw-acl td { padding: 2px 6px 2px 0; border-top: 1px solid var(--my-line); max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ipw-acl tr.deny td { color: var(--my-danger); }
.ipt-acl .ipt-level { width: 1%; }
.ipt-acl .ipt-x { width: 1%; text-align: right; }
.ipt-inh td { opacity: .7; }
.ipt-src { margin-left: 6px; color: var(--my-muted); font-size: 10px; }
.ipt-changed-row td:first-child { font-weight: 600; }
.ipt-removed td { text-decoration: line-through; opacity: .6; }
.ipt-flash td { background: color-mix(in oklab, var(--my-accent) 22%, transparent); transition: background .3s; }
@media (prefers-reduced-motion: reduce) { .ipt-flash td { transition: none; } }
.ipt-info { padding: 4px 6px; border-left: 2px solid var(--my-accent); background: color-mix(in oklab, var(--my-accent) 10%, transparent); font-size: 11px; }
.ipt select, .ipt-mode input { padding: 1px 4px; font-size: 11px; }
.ipt-del { border: 0; background: transparent; color: inherit; padding: 0 6px; font-size: 14px; line-height: 18px; cursor: pointer; }
.ipt-del:disabled { cursor: default; }
.ipt-bar { display: flex; gap: 6px; }
.ipt-link { border: 0; background: transparent; color: inherit; padding: 0; font: inherit; cursor: pointer; }
.ipw-check { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
.ipw-check input { margin: 0; }
.ipt-mode { display: flex; align-items: center; gap: 8px; }
.ipt-mode > span:first-child { color: var(--my-muted); }
.ipt-mode input { width: 5em; font-family: Consolas, 'Cascadia Mono', monospace; }
.ipw-btn { flex: 0 0 auto; padding: 2px 8px; font-size: 11px; }
</style>
