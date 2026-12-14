<script setup lang="ts">
// shared/navigator-ui/NavNotice.vue (1.0.0, 2026-12-13): the message in a pane's middle, for what has nothing to show
// (GEM Files: an empty folder, nothing matching, a folder that can't be read, a slow read; GEM Web: a page that
// couldn't open). A picture, a title, a hint, a line under it (an address) and one button, all optional but the
// title. Where it sits is its widget's (GEM Files lays it over the list, click-through but for its button; GEM Web
// in the page's place). Its look is the <style skin> below (worn with `@look navigator-ui;`).
import type { NavNoticeData } from './types'

defineProps<{ notice: NavNoticeData }>()
</script>

<template>
  <div class="lib-nav-notice" data-gem-skin="notice" :data-gem-state="notice.kind"
       :role="notice.kind === 'error' ? 'alert' : 'status'" aria-live="polite">
    <span v-if="notice.icon" class="lib-nav-notice-icon" data-gem-skin="notice-icon" aria-hidden="true">{{ notice.icon }}</span>
    <strong class="lib-nav-notice-title" data-gem-skin="notice-title">{{ notice.title }}</strong>
    <span v-if="notice.hint" class="lib-nav-notice-hint" data-gem-skin="notice-hint">{{ notice.hint }}</span>
    <span v-if="notice.detail" class="lib-nav-notice-detail" data-gem-skin="notice-detail">{{ notice.detail }}</span>
    <button v-if="notice.action" type="button" class="lib-nav-notice-action" @click.stop="notice.action?.run()">{{ notice.action.label }}</button>
  </div>
</template>

<style scoped>
.lib-nav-notice {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: var(--space-md, 12px);
  box-sizing: border-box;
  text-align: center;
}
.lib-nav-notice-icon { font-size: calc(var(--base-font-size, 14px) * 2.6); line-height: 1; margin-bottom: 4px; }
.lib-nav-notice-title { font-size: 1.15em; max-width: 28em; }
.lib-nav-notice-hint { font-size: 0.9em; max-width: 34em; line-height: 1.4; }
.lib-nav-notice-detail { font-size: 0.85em; max-width: 36em; overflow-wrap: anywhere; }
.lib-nav-notice-action { margin-top: 8px; pointer-events: auto; }
</style>

<style skin>
/* navigator-ui 1.0.0 (2026-12-13): GEM Navigator's shared look. Its two halves (GEM Files, GEM Web) are one skin family:
   a skin made for one shows for the other on the Skins page, worn as it is (the slots matched by name). Here: the
   colours both use (each widget adds its own groups) and the message in a pane's middle. */
@family gem-navigator;

@colours navigator "GEM Navigator" {
    text "Text": theme(fg);
    muted "Quiet text": theme(muted);
    accent "Accent": control theme(accent);
    halo "Text halo": decor var(--gem-text-halo);
    danger "Errors": theme(danger);
}

@slot notice "Message" states(empty "Empty folder", no-match "Nothing matches", error "Can't open", loading "Reading");
@slot notice-icon "Message: picture";
@slot notice-title "Message: title";
@slot notice-hint "Message: hint";
@slot notice-detail "Message: address";

notice { animation: nav-notice-in 220ms ease-out; color: var(--my-text); }
notice-icon { opacity: 70%; text-shadow: 0 0 6px var(--my-halo); }
notice-icon:loading { animation: nav-notice-reading 1100ms ease-in-out infinite alternate; }
notice-icon:error { opacity: 85%; }
notice-title { font-weight: 600; text-shadow: 0 1px 2px var(--my-halo), 0 0 2px var(--my-halo), 0 0 4px var(--my-halo), 0 0 9px mix(var(--my-halo) 85%, transparent); }
notice-title:error { color: var(--my-danger); }
notice-hint { color: var(--my-muted); text-shadow: 0 1px 2px var(--my-halo), 0 0 2px var(--my-halo), 0 0 4px var(--my-halo), 0 0 9px mix(var(--my-halo) 85%, transparent); }
notice-detail { color: var(--my-muted); opacity: 80%; }

@keyframes nav-notice-in { from { opacity: 0%; translate: 0px 6px; } to { opacity: 100%; translate: 0px 0px; } }
@keyframes nav-notice-reading { from { opacity: 35%; } to { opacity: 80%; } }
</style>
