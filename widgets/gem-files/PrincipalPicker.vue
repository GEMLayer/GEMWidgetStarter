<script setup lang="ts">
// widgets/items/PrincipalPicker.vue
//
// NEW (0.13.0, GEM Layer 2026-11-05, H4c-3): people and groups by name, for the Permissions tab (a new owner, an
// allowed or a denied row). Opened by a click (openPicker): its first search asks for the Permissions grant once
// and lists the well-known ones (Everyone, Users, Administrators, SYSTEM...); typing searches this computer, then
// the domain when the PC is joined (it may not answer in time: said, and "DOMAIN\name" still works through
// "Use the name typed"). Enter: the name typed; Escape: closes the picker only (the tab takes the focus back).
// 0.13.1 (H4c-4): it takes the tab's place while open (the window doesn't grow); choosing an owner, an account
// Windows lets own it only with administrator rights is tagged "needs admin" (still allowed: Save offers "Retry as
// administrator").
import { ref, onMounted, inject } from 'vue'
import type { WidgetSdk } from 'gem/widgets'
import { filesWords } from './words'
const { t } = filesWords(inject<WidgetSdk>('widgetSdk'))   // NEW (0.28.0): its words in GEM Layer's language
import type { FsPrincipal } from 'gem/widgets'
import type { PermissionsDraft } from './permissionsDraft'

const props = defineProps<{ d: PermissionsDraft }>()
const { picker, query, found, searching, unreachable, pickerNote, closePicker, pick, useTyped, ownerNeedsAdmin } = props.d

const input = ref<HTMLInputElement | null>(null)
onMounted(() => input.value?.focus())

// CHANGED (0.28.0): said in GEM Layer's language (a whole word per kind: was "Domain " + "group")
const titleOf = (p: 'owner' | 'allow' | 'deny') => p === 'owner' ? t('Choose the new owner') : p === 'allow' ? t('Give access to') : t('Deny access to')

function kindOf(p: FsPrincipal): string {
  const domain = p.source === 'domain'
  return p.kind === 'group' ? (domain ? t('Domain group') : t('Group')) : p.kind === 'user' ? (domain ? t('Domain user') : t('User')) : t('Built-in')
}
</script>

<template>
  <div class="ipp" data-gem-skin="picker" @keydown.esc.stop.prevent="closePicker">
    <div class="ipp-head">
      <span>{{ picker ? titleOf(picker) : '' }}</span>
      <button type="button" class="ipw-btn" @click="closePicker">{{ t('Cancel') }}</button>
    </div>
    <input ref="input" v-model="query" class="ipp-input" type="text" spellcheck="false"
           :placeholder="t('Type a name, or DOMAIN\\name')"
           @keydown.enter.prevent="useTyped" />
    <ul v-if="found.length" class="ipp-list">
      <li v-for="p in found" :key="p.id">
        <button type="button" class="ipp-item" data-gem-skin="pick-row" :title="p.id" @click="pick(p)">
          <span class="ipp-name">{{ p.name }}</span>
          <span v-if="picker === 'owner' && ownerNeedsAdmin(p.id)" class="ipp-admin" data-gem-skin="admin-tag"
                :title="t('Windows lets this account own it only with administrator rights: Save will offer to retry as administrator')">{{ t('needs admin') }}</span>
          <span class="ipp-kind">{{ kindOf(p) }}</span>
        </button>
      </li>
    </ul>
    <p v-if="searching" class="ipw-muted">{{ t('Searching…') }}</p>
    <p v-else-if="query.trim() && !found.length" class="ipw-muted">{{ t('No one found by that name.') }}</p>
    <p v-if="unreachable" class="ipw-note">{{ t('The domain didn’t answer in time: only this computer’s accounts are listed. Type DOMAIN\\name to use one anyway.') }}</p>
    <p v-if="pickerNote" class="ipw-error">{{ pickerNote }}</p>
    <button v-if="query.trim()" type="button" class="ipw-btn ipp-typed" :disabled="searching" @click="useTyped">{{ t('Use “{name}”', { name: query.trim() }) }}</button>
  </div>
</template>

<style scoped>
/* 0.19.1 (2026-12-13): the box and its rows are GEM Files' slots (picker, pick-row; Widget.vue's <style skin>), its
   field and buttons GEM Layer's controls, its colours the skin's. Here: the structure. */
.ipp { display: flex; flex-direction: column; gap: 6px; padding: 8px; }
.ipp-head { display: flex; align-items: center; justify-content: space-between; font-weight: 600; }
.ipp-input { padding: 3px 6px; font-size: 12px; }
.ipp-list { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow-y: auto; scrollbar-width: thin; }
.ipp-item { border: 0; background: transparent; color: inherit; display: flex; width: 100%; align-items: baseline; gap: 8px; padding: 3px 6px; font-size: 12px; text-align: left; cursor: pointer; }
.ipp-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ipp-kind { flex: 0 0 auto; color: var(--my-muted); font-size: 11px; }
.ipp-admin { flex: 0 0 auto; padding: 0 5px; font-size: 10px; line-height: 14px; }
.ipp-typed { align-self: flex-start; }
.ipw-btn { flex: 0 0 auto; padding: 2px 8px; font-size: 11px; }
.ipw-muted, .ipw-note { margin: 0; color: var(--my-muted); font-size: 11px; }
.ipw-error { margin: 0; color: var(--my-danger); font-size: 11px; }
</style>
