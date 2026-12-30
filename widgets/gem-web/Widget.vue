<script setup lang="ts">
// widgets/web/Widget.vue
//
// GEM WEB 0.1 (2026-12-08; claude/web-navigator-batch1-design.md section 10). GEM Navigator gives it a pane's web
// addresses (applyExternalCwd, with how the pane got there: go / back / forward); it shows them in a BROWSING surface
// (sdk.web().surface(el, { browse: true })) filling the pane, and tells GEM Layer where the page went:
//   - the page's history (WebSurface.onHistory: Chromium's list) is compared with the last one seen:
//       a new entry                         a new page: sdk.navigate(url)            (a step in the pane's history)
//       the same entry, another address     a replace: { replace: true }             (a redirect, the site's own,
//                                                                                     desktop / mobile: never a step)
//       the index moved to an entry seen    Back / Forward: { step: 'back' | 'forward' } (the mouse's own buttons, a
//                                                                                     site's Back: the pane steps too)
//   - a new page the page itself went to (a redirect by script: WebHistory.byPage): { leftByItself: true }, so GEM
//     Shell's Back skips the page that sent us on (2026-12-10; as Chrome: Back gets out of a redirecting page)
//   - GEM Layer's Back / Forward: the page's own Back / Forward when its neighbouring entry is that address (its scroll,
//     forms and state kept), else the address is loaded.
// The page is a native window over the widget: nothing of the widget can cover it. "Couldn't open this page" hides the
// page's frame (GEM Layer then suspends it) and shows the message in its place, with Retry.
// Its title, icon and connection go to GEM Layer's path bar and tab by themselves (the surface knows its pane).
import { computed, inject, onBeforeUnmount, ref } from 'vue'
import type { WidgetSdk, WebSurface, WebHistory, WebLoaded } from 'gem/widgets'
// 0.2.0 (2026-12-13): GEM Navigator's shared look (its skin family with GEM Files, colours, the message in a pane's middle)
import { NavNotice, type NavNoticeData } from '@shared/navigator-ui'

const sdk = inject<WidgetSdk>('widgetSdk')
const frame = ref<HTMLElement | null>(null)

// NEW (0.3.0, 2026-12-30; GEM Layer's V3): its words in GEM Layer's language (sdk.i18n(); its French in
// locales/fr.json). An older GEM Layer: the English, its {blanks} filled.
// i18n: words (title)
const i18n = sdk?.i18n?.()
const t = (text: string, vars?: Record<string, unknown>): string =>
    i18n ? i18n.t(text, vars) : vars ? text.replace(/\{(\w+)\}/g, (all, k: string) => k in vars ? String(vars[k]) : all) : text

// 0.2.1 (2026-12-13, Guillaume: the Skins page's stage showed no page): IN A PREVIEW (Appearance's, Add widget's, the
// Skins page's stage), no page is loaded: previews never reach the network (GEM Layer's rule: looking costs nothing),
// and a page is a native window that can't be scaled into a stage. GEM Web draws a sketch of a page instead, its
// loading line breathing every few seconds, so its skin can be seen.
const preview = !!sdk?.inPreview?.()
const SAMPLE_RESULTS = [
    { title: 'GEM Layer: widgets, hubs and skins', lines: [92, 70] },
    { title: 'Making a skin for GEM Navigator', lines: [86, 58] },
    { title: 'Themes from your wallpaper', lines: [90, 64] },
]

const loading = ref(false)
const failure = ref<{ url: string; message: string } | null>(null)

let surface: WebSurface | null = null
let creating: Promise<boolean> | null = null
/** The address the page is at, as GEM Layer knows it (what we reported, or were given). */
let current = ''
/** The page's history list last seen (onHistory). */
let last: WebHistory | null = null
const offs: Array<() => void> = []

// ── Addresses ──

function isWeb(url: string): boolean {
    return /^https?:\/\//i.test(url)
}

/** Two addresses the same page (the fragment aside). */
function same(a: string | undefined, b: string | undefined): boolean {
    if (!a || !b) return false
    try {
        const x = new URL(a), y = new URL(b)
        x.hash = ''; y.hash = ''
        return x.href === y.href
    } catch { return a === b }
}

// ── The surface ──

function ensureSurface(url: string): Promise<boolean> {
    if (surface) return Promise.resolve(true)
    if (creating) return creating
    creating = (async () => {
        const web = sdk?.web?.()
        if (!web || !frame.value) { showFailure(url, "GEM Layer didn't give GEM Web its web pages."); return false }
        loading.value = true
        const s = await web.surface(frame.value, { url, browse: true, version: 'auto' })
        if (!s || (s as { ok?: boolean }).ok === false) {
            loading.value = false
            showFailure(url, (s as { error?: string })?.error ?? t('This page can’t be shown.'))
            return false
        }
        surface = s as WebSurface
        current = url
        if (surface.onHistory) offs.push(surface.onHistory(onHistory))
        if (surface.onLoaded) offs.push(surface.onLoaded(onLoaded))
        offs.push(surface.onNavigate(() => cancelFailure()))   // NEW (2026-12-09): a new load: a failure waiting is dropped
        return true
    })().finally(() => { creating = null })
    return creating
}

// The sample's loading line: on 1.8 s, off 2.6 s
let sampleTimer: ReturnType<typeof setTimeout> | null = null
function sampleLoad(on: boolean) {
    loading.value = on
    sampleTimer = setTimeout(() => sampleLoad(!on), on ? 1800 : 2600)
}
if (preview) sampleLoad(true)

onBeforeUnmount(() => {
    if (sampleTimer) clearTimeout(sampleTimer)
    cancelFailure()
    for (const off of offs) off()
    surface?.dispose()
    surface = null
})

// ── GEM Navigator gives a location ──

async function applyExternalCwd(locator: string, opts?: { select?: string; step?: 'go' | 'back' | 'forward' }) {
    if (preview) { current = locator; return }   // 0.2.1: a preview loads no page (its sketch shows)
    if (!locator || !isWeb(locator)) return
    if (surface && same(locator, current) && !failure.value) return   // already there (our own report coming back)
    failure.value = null
    if (!surface) {
        current = locator
        await ensureSurface(locator)
        return
    }
    const step = opts?.step
    const h = last
    // The page's own Back / Forward when its neighbouring entry is that address: the page as it was
    if (h && step === 'back' && h.index > 0 && same(h.entries[h.index - 1]?.url, locator)) {
        current = locator
        surface.back()
        return
    }
    if (h && step === 'forward' && h.index < h.entries.length - 1 && same(h.entries[h.index + 1]?.url, locator)) {
        current = locator
        surface.forward()
        return
    }
    current = locator
    loading.value = true
    const r = await surface.load(locator)
    if (!r.ok) {
        loading.value = false
        showFailure(locator, r.error ?? t('This page can’t be shown.'))
    }
}

function getNavState() {
    return { cwd: current || null }
}

defineExpose({ applyExternalCwd, getNavState })

// ── The page moves: tell GEM Layer ──

function onHistory(h: WebHistory) {
    const prev = last
    last = h
    const now = h.entries[h.index]
    if (!now || !isWeb(now.url)) return
    if (same(now.url, current)) return   // where GEM Layer already is (our load, our Back / Forward)
    let options: { replace?: boolean; step?: 'back' | 'forward'; leftByItself?: boolean } = { replace: true }
    if (prev) {
        const prevNow = prev.entries[prev.index]
        if (prevNow && prevNow.id === now.id) options = { replace: true }   // the same entry, another address
        else {
            const was = prev.entries.findIndex(e => e.id === now.id)
            if (was >= 0) options = { step: was < prev.index ? 'back' : 'forward' }   // an entry seen: Back / Forward
            // a new entry: a new page. NEW (2026-12-10, Back past redirects): a new load the PAGE started (a script, a
            // timed redirect: not a click) means the page before sent us on by itself: GEM Layer's Back skips it
            else options = h.byPage && h.navSeq !== prev.navSeq ? { leftByItself: true } : {}
        }
    }
    current = now.url
    void sdk?.navigate?.(now.url, options)
}

function onLoaded(l: WebLoaded) {
    // CHANGED (2026-12-09): a load a newer one replaced (a Back during a load, a site's own redirects: it ends with
    // ConnectionAborted) is no failure, and the newer one is still loading
    if (l.superseded) return
    loading.value = false
    // CHANGED (2026-12-12): a link that turned into a download leaves the page as it was (its message, if shown, goes)
    if (l.ok) { cancelFailure(); if (l.download) failure.value = null; return }
    if (l.error === 'OperationCanceled') return   // cancelled: another page took its place
    // NEW (2026-12-09, Guillaume: the message flashed for half a second on Back, on the New York Times): the page's next
    // load often starts just after the old one ended aborted; the message waits FAILURE_GRACE_MS and goes if one does
    const url = current
    const message = l.certificate ? describeError('CertificateIsInvalid') : describeError(l.error)
    cancelFailure()
    failureTimer = setTimeout(() => { failureTimer = null; showFailure(url, message) }, FAILURE_GRACE_MS)
}

const FAILURE_GRACE_MS = 700
let failureTimer: ReturnType<typeof setTimeout> | null = null
function cancelFailure() {
    if (failureTimer) { clearTimeout(failureTimer); failureTimer = null }
}

// ── "Couldn't open this page" ──

function showFailure(url: string, message: string) {
    failure.value = { url, message }
}

/** 0.2.0: the failure as navigator-ui's message (GEM Files' notices look the same, and a skin dresses both). */
const failureNotice = computed<NavNoticeData | null>(() => failure.value && {
    kind: 'error',
    icon: '🌐',
    title: t('Couldn’t open this page'),
    hint: failure.value.message,
    detail: failure.value.url,
    action: { label: t('Retry'), run: () => { void retry() } },
})

function hostOf(url: string): string {
    try { return new URL(url).host } catch { return url }
}

function describeError(error: string): string {
    const host = hostOf(current)
    switch (error) {
        case 'HostNameNotResolved':
            return t('GEM Web couldn’t find {host}. Check the address, or your connection.', { host })
        case 'Disconnected': case 'CannotConnect': case 'ConnectionAborted': case 'ConnectionReset':
            return t('GEM Web couldn’t connect to {host}. Check your internet connection.', { host })
        case 'Timeout':
            return t('{host} took too long to answer.', { host })
        case 'CertificateCommonNameIsIncorrect': case 'CertificateExpired': case 'ClientCertificateContainsErrors':
        case 'CertificateRevoked': case 'CertificateIsInvalid':
            return t('{host} couldn’t prove it is {host}: someone may be pretending to be it. GEM Web stopped there.', { host })
        case 'ServerUnreachable':
            return t('{host} can’t be reached right now.', { host })
        default:
            return error ? t('GEM Web couldn’t open this page ({error}).', { error }) : t('GEM Web couldn’t open this page.')
    }
}

async function retry() {
    const url = failure.value?.url || current
    failure.value = null
    if (!surface) { await ensureSurface(url); return }
    loading.value = true
    surface.reload()
}
</script>

<template>
    <div class="gem-web">
        <div class="loading-line" data-gem-skin="loading-line" :data-gem-state="loading ? 'loading' : undefined" aria-hidden="true"></div>
        <div v-show="!failure" ref="frame" class="page">
            <!-- 0.2.1: in a preview, a sketch of a page (a site's content: not GEM Web's skin) -->
            <div v-if="preview" class="sample" :aria-label="t('An example page')">
                <div class="sample-bar"><i class="sample-logo"></i><i class="sample-line" style="width: 22%"></i><i class="sample-line sample-right" style="width: 12%"></i></div>
                <div class="sample-search"><span>{{ t('gem layer skins') }}</span></div>
                <div v-for="r in SAMPLE_RESULTS" :key="r.title" class="sample-result">
                    <span class="sample-title">{{ t(r.title) }}</span>
                    <i v-for="(w, i) in r.lines" :key="i" class="sample-line" :style="{ width: w + '%' }"></i>
                </div>
            </div>
        </div>
        <NavNotice v-if="failureNotice" class="web-notice" :notice="failureNotice" />
    </div>
</template>

<style scoped>
.gem-web {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
}

/* The loading line: always its 2px (the page doesn't move when it shows). 0.2.0: its look and motion are the skin's
   (loading-line:loading below). */
.loading-line {
    flex: 0 0 2px;
}

.page {
    flex: 1 1 auto;
    min-height: 0;
    position: relative;
}

/* 0.2.1: the preview's sketch of a page (a site's own look: plain theme colours, never a skin's) */
.sample {
    position: absolute;
    inset: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px 8%;
    background: var(--gem-bg, #1e1e1e);
    color: var(--gem-fg, #eee);
    font-size: 12px;
}
.sample-bar { display: flex; align-items: center; gap: 10px; padding-bottom: 8px; border-bottom: 1px solid var(--gem-border, #444); }
.sample-logo { width: 18px; height: 18px; border-radius: 50%; background: var(--gem-accent, #4ea1ff); opacity: .8; }
.sample-right { margin-left: auto; }
.sample-line { display: block; height: 6px; border-radius: 3px; background: color-mix(in oklab, var(--gem-fg, #eee) 18%, transparent); }
.sample-search { align-self: center; width: min(70%, 420px); padding: 6px 14px; border: 1px solid var(--gem-border, #444); border-radius: 999px; color: var(--gem-fg-muted, #999); }
.sample-result { display: flex; flex-direction: column; gap: 5px; max-width: 560px; }
.sample-title { color: var(--gem-accent, #4ea1ff); font-weight: 600; }

/* 0.2.0: "Couldn't open this page" is navigator-ui's NavNotice, in the page's place */
.web-notice {
    flex: 1 1 auto;
    min-height: 0;
}
</style>

<style skin>
/* GEM Web 0.2.0 (2026-12-13; GEM Layer's claude/shell-changes-2026-12-13-navigator-ui.md): its look, its default skin.
   It wears GEM Navigator's (shared/navigator-ui: the family gem-navigator with GEM Files, the colours, the message);
   its own part is the loading line. The page itself is the site's, and the path bar, tabs and site button around it
   are GEM Layer's. */
@look navigator-ui;

@slot loading-line "Loading line" states(loading "Loading");

/* While loading, the line breathes in the accent. (0.1 swept a band across it; the skin language moves a decoration
   by px only, ±512, so a sweep can't cross a wide pane: noted in claude/skin-editor-gaps.md, % translate.) */
loading-line:loading { background-color: var(--my-accent); animation: web-loading 900ms ease-in-out infinite alternate; }

@keyframes web-loading { from { opacity: 25%; } to { opacity: 90%; } }
</style>
