<!-- widgets/console/ConsoleView.vue -->
<!--
    One view of the instance's consoles (consoles.ts): the tabs (＋ the default shell, ▾ another one, ⋯ more), the path
    field and favorites outside a pane (the sidebar, the toolbar's popover), a move waiting for the prompt, and the
    active terminal. 0.2.0: mode 'part' (TerminalPart.vue, in another widget): no path field, no ★, no fold (the host
    says where); the "Tool output" tab shows a dot when it printed while hidden. The keys inside the terminal are the console's (sdk.terminal().captureKeys) while you work in it.
-->
<template>
    <div class="gc-root" :class="['m-' + mode, { narrow }]">
        <div class="gc-bar" data-gem-skin="chrome">
            <!-- 0.2.1: GEM Layer's tab strip (<gem-tab-strip>): ✕ and middle-click close (the others keep their widths while
                 you close several), ← / → between tabs, the tabs scroll sideways when they don't fit -->
            <gem-tab-strip class="gc-tabs" :items="tabItems" :active-id="activeId" variant="header" overflow="scroll"
                           closable :label="t('Consoles')" :close-tip="t('Close this console')"
                           @activate="(id: string) => pick(Number(id))" @close="(id: string) => closeTab(Number(id))">
                <template #title="{ tab }">
                    <span class="gc-tl" :class="{ ended: endedIds.has(tab.id) }">{{ tab.title }}</span>
                </template>
                <template #badge="{ tab }">
                    <span v-if="tab.badge === 'busy'" class="gc-busy" :aria-label="t('Running a command')"></span>
                    <span v-else-if="tab.badge === 'unread'" class="gc-unread" :aria-label="t('New output')"></span>
                    <span v-else-if="tab.id === STARTING" class="gc-spin gc-spin-sm" aria-hidden="true"></span>
                </template>
            </gem-tab-strip>
            <button class="gc-ib" data-gem-skin="tool" type="button" :disabled="!canStart" v-gem-tooltip="newTip" :aria-label="t('New console')" @click="startDefault">＋</button>
            <button ref="shellBtn" class="gc-ib gc-caret" data-gem-skin="tool" type="button" :disabled="!canStart" v-gem-tooltip="t('New console in another shell')"
                    :aria-label="t('Choose a shell')" @click="pickShell(shellBtn)">▾</button>
            <button ref="moreBtn" class="gc-ib" data-gem-skin="tool" type="button" v-gem-tooltip="t('More')" :aria-label="t('More')" @click="more">⋯</button>
            <button v-if="mode === 'toolbar'" class="gc-ib" data-gem-skin="tool" type="button" v-gem-tooltip="t('Fold (the consoles keep running)')" :aria-label="t('Fold')" @click="emit('fold')">⌃</button>
        </div>

        <div v-if="mode === 'sidebar' || mode === 'toolbar'" class="gc-path" data-gem-skin="chrome">
            <gem-path-input class="gc-pin" :model-value="typed" kind="folder" :placeholder="t('Folder (Enter to go there)')"
                            @update:model-value="(v: string) => typed = v" @enter="go" />
            <button v-if="hasFavorites" ref="favBtn" class="gc-ib" data-gem-skin="tool" type="button" v-gem-tooltip="t('Go to a favorite')" :aria-label="t('Favorites')" @click="favorites">★</button>
        </div>

        <div v-if="pending" class="gc-pending" data-gem-skin="pending" role="status">
            <span class="gc-pt" v-gem-tooltip="pendingWhy">{{ pendingSaid[0] }}<b>{{ pendingName }}</b>{{ pendingSaid[1] }}</span>
            <button class="gc-link" data-gem-skin="link" type="button" @click="con.cancelPending()">{{ t('Cancel') }}</button>
        </div>

        <div class="gc-main" data-gem-skin="terminal">
            <div ref="termEl" class="gc-term" :class="{ hidden: !current }" @contextmenu="onRightClick"></div>
            <!-- 0.4.0: the screen over the terminal (a skin's scanlines, its glass) -->
            <i class="gc-screen" data-gem-skin="screen" aria-hidden="true"></i>
            <div v-if="!current" class="gc-empty">
                <template v-if="con.st.state === 'loading'"><span class="gc-spin" :aria-label="t('Loading')"></span></template>
                <template v-else-if="con.st.starting">
                    <div class="gc-starting" role="status">
                        <span class="gc-spin"></span>
                        <span>{{ startingText }}</span>
                    </div>
                    <p v-if="con.st.state === 'declined'" class="gc-dim gc-note">{{ t('GEM Layer asks you first: a console runs any command as you.') }}</p>
                </template>
                <template v-else-if="con.st.state === 'no-api'">
                    <p>{{ t('This version of GEM Layer can’t run consoles yet.') }}</p>
                </template>
                <template v-else-if="con.st.state === 'unavailable'">
                    <p>{{ con.st.reason || t('Consoles aren’t available on this computer.') }}</p>
                </template>
                <template v-else>
                    <div class="gc-split">
                        <button class="gc-start" data-gem-skin="start" type="button" @click="startDefault">
                            <span class="gc-prompt">&gt;_</span>
                            <span>{{ startLabel }}</span>
                        </button>
                        <button ref="startPickBtn" class="gc-start gc-start-pick" data-gem-skin="start" type="button" v-gem-tooltip="t('Start another shell')"
                                :aria-label="t('Choose the shell to start')" @click="pickShell(startPickBtn)">▾</button>
                    </div>
                    <p v-if="con.st.startIn" class="gc-dim gc-where" v-gem-tooltip="con.st.startIn">{{ t('in {folder}', { folder: con.st.startIn }) }}</p>
                    <p v-if="con.st.state === 'declined'" class="gc-dim gc-note">{{ t('GEM Layer asks you first: a console runs any command as you.') }}</p>
                    <p v-if="error" class="gc-err">{{ error }}</p>
                </template>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, inject, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { observeSize } from 'gem/widgets'
import type { WidgetSdk, FavoriteTreeNode, TabItem } from 'gem/widgets'
import { consoleWords, folderName, isFolderPath, samePath, type Consoles, type Tab } from './consoles'

const props = defineProps<{
    con: Consoles
    mode: 'grid' | 'sidebar' | 'toolbar' | 'part'
    /** The user's last shell (view.shell). */
    savedShell?: string
}>()
const emit = defineEmits<{
    (e: 'shell', id: string): void
    (e: 'fold'): void
}>()

const sdk = inject<WidgetSdk>('widgetSdk')!
const ui = sdk.ui!()
const t = consoleWords(sdk)   // 0.5.0: in GEM Layer's language
const con = props.con
const termEl = ref<HTMLElement | null>(null)
const shellBtn = ref<HTMLElement | null>(null)
const startPickBtn = ref<HTMLElement | null>(null)
const moreBtn = ref<HTMLElement | null>(null)
const favBtn = ref<HTMLElement | null>(null)
const error = ref('')
const typed = ref('')
const width = ref(600)

const tabs = computed(() => con.tabs.value)
const current = computed(() => con.active.value)
const pending = computed(() => current.value?.pending ?? null)
const pendingName = computed(() => pending.value ?? '')
const pendingWhy = computed(() => current.value?.busy
    ? t('A program is running in this console: it moves once the program ends.')
    : t('Something is typed at the prompt: it moves once you erase it (Backspace) or run it (Enter). After arrows, Tab or Esc, only once you run it.'))
/** 0.5.0: "Moves to <b>folder</b> at the next prompt", the folder in bold where the language puts it (no v-html). */
const pendingSaid = computed(() => {
    const said = current.value?.busy ? t('Moves to {folder} when the command ends') : t('Moves to {folder} at the next prompt')
    const i = said.indexOf('{folder}')
    return i < 0 ? [said + ' ', ''] : [said.slice(0, i), said.slice(i + '{folder}'.length)]
})
const narrow = computed(() => width.value < 360)
const hasFavorites = typeof sdk.getGlobalFavorites === 'function'
const canStart = computed(() => (con.st.state === 'ready' || con.st.state === 'declined') && !con.st.starting)
const defaultId = computed(() => con.defaultShell(props.savedShell) ?? (con.st.state === 'declined' ? (props.savedShell || USUAL_SHELLS[0].id) : null))
const startLabel = computed(() => {
    const id = defaultId.value
    if (!id || !con.st.shells.length) return t('Start a console')
    return t('Start {shell}', { shell: con.shellLabel(id) })
})
const newTip = computed(() => defaultId.value && con.st.shells.length ? t('New console ({shell})', { shell: con.shellLabel(defaultId.value) }) : t('New console'))
/** 0.5.0: "Starting PowerShell 7…" (a whole sentence: "a console" when no shell is named). */
const startingText = computed(() => !con.st.starting ? '' : con.st.shells.length ? t('Starting {shell}…', { shell: con.st.starting }) : t('Starting a console…'))

// 0.2.1: the tabs as GEM Layer's tab strip takes them (ids are the consoles' keys, as text); a console starting is a
// last tab that can't be chosen yet
const STARTING = '__starting__'
const tabItems = computed<TabItem[]>(() => {
    const list: TabItem[] = tabs.value.map((tab: Tab) => ({
        id: String(tab.key),
        title: tabTitle(tab),
        tip: tabTip(tab),
        badge: tab.busy ? 'busy' as const : tab.unread ? 'unread' as const : null,
    }))
    if (con.st.starting && tabs.value.length) {
        list.push({ id: STARTING, title: String(con.st.starting), disabled: true, disabledReason: startingText.value, closable: false })
    }
    return list
})
const activeId = computed(() => current.value ? String(current.value.key) : null)
const endedIds = computed(() => new Set(tabs.value.filter((tab: Tab) => tab.ended).map((tab: Tab) => String(tab.key))))

function tabTitle(tab: Tab): string {
    if (tab.kind === 'output') return tab.label
    const where = tab.cwd ? folderName(tab.cwd) : ''
    if (narrow.value || (props.mode !== 'grid' && props.mode !== 'part')) return where || shortShell(tab.shell)
    return where ? `${shortShell(tab.shell)} · ${where}` : tab.label
}
function tabTip(tab: Tab): string {
    return [tab.label, tab.cwd, tab.busy ? t('Running a command') : '', tab.ended ? t('Ended') : ''].filter(Boolean).join('\n')
}
function shortShell(id: string): string {
    if (id === 'pwsh' || id === 'powershell') return 'PS'
    if (id === 'cmd') return 'cmd'
    if (id === 'bash') return 'bash'
    if (id.startsWith('wsl:')) return id.slice(4)
    return id
}

// The path field follows the active console (unless you're typing in it)
watch(() => current.value?.cwd, cwd => {
    const el = document.activeElement
    if (cwd && !(el && el.closest('.gc-path'))) typed.value = cwd
}, { immediate: true })

async function start(shell: string | null) {
    error.value = ''
    const err = await con.open(shell)
    if (err) { error.value = err; return }
    if (shell) emit('shell', shell)
    await nextTick()
    con.focus()
}
function startDefault() { void start(defaultId.value) }

// Before the first permission, GEM Layer doesn't list this computer's shells to the widget: the usual ones are offered
// (one that isn't installed says so when started). 0.1.4: Linux's, on a Linux GEM Layer.
// The OS from GEM Layer's backend (sdk.platform, 2026-11-06): the web view's user agent didn't say Windows. An older
// GEM Layer without it ran on Windows only.
const ON_WINDOWS = (sdk.platform?.() ?? 'win32') === 'win32'
const USUAL_SHELLS = ON_WINDOWS ? [
    { id: 'powershell', label: 'Windows PowerShell' },
    { id: 'pwsh', label: 'PowerShell 7' },
    { id: 'cmd', label: 'Command Prompt' },   // the shells' own names (Windows shows Command Prompt as « Invite de commandes »: the host's list has it in Windows' words)
    { id: 'bash', label: 'Git Bash' },
] : [
    { id: 'bash', label: 'Bash' },
    { id: 'zsh', label: 'Zsh' },
    { id: 'fish', label: 'Fish' },
]

/** ▾ (the tab bar's, or the Start button's): a console in the shell you choose, remembered as your usual one. */
async function pickShell(anchor: HTMLElement | null) {
    if (!anchor) return
    const list = con.st.shells.length ? con.st.shells : USUAL_SHELLS
    const id = await ui.menu(anchor, list.map((s: { id: string; label: string; version?: string }) => ({ id: s.id, label: s.label, title: s.version || undefined })), { preferred: defaultId.value ?? undefined, label: t('Shells') })
    if (id) void start(id)
}

function pick(key: number) {
    con.select(key)
    void nextTick(() => con.focus())
}

async function closeTab(key: number) {
    const tab = tabs.value.find((x: Tab) => x.key === key)
    if (tab?.busy && !tab.ended) {
        const ok = await ui.confirm(t('It is running a command: closing it ends the command too.'), { title: t('Close this console?'), okLabel: t('Close it'), danger: true })
        if (!ok) return
    }
    await con.close(key)
}

async function more() {
    if (!moreBtn.value) return
    const tab = current.value
    const items = [
        { id: 'copy', label: t('Copy the selection'), disabled: !tab?.rt.term.hasSelection() },
        { id: 'clear', label: t('Clear the screen'), disabled: !tab },
        { id: 'restart', label: t('Restart this console'), disabled: !tab?.ended },
        { id: 'close', label: t('Close this console'), disabled: !tab },
    ]
    const id = await ui.menu(moreBtn.value, items, { label: t('Console') })
    if (!tab) return
    if (id === 'copy') void con.copySelection(tab)
    else if (id === 'clear') tab.rt.term.clear()
    else if (id === 'restart') { const err = await con.restart(tab.key); if (err) error.value = err }
    else if (id === 'close') void closeTab(tab.key)
}

// Right-click: copies the selection (as Windows Terminal does)
function onRightClick(e: MouseEvent) {
    const tab = current.value
    if (!tab || !tab.rt.term.hasSelection()) return
    e.preventDefault()
    void con.copySelection(tab)
}

/** The path field: Enter moves the active console there (or the next one starts there). */
function go(text?: string) {
    const folder = String(text ?? typed.value ?? '').trim()
    if (!folder) return
    if (!isFolderPath(folder)) { error.value = t('Type a folder’s full path.'); return }
    error.value = ''
    if (!current.value || current.value.ended) { con.st.startIn = folder; return }
    if (samePath(folder, current.value.cwd)) return
    void con.moveTo(folder)
    con.focus()
}

/** ★: your favorite folders (one folder each), the active console goes there. */
async function favorites() {
    if (!favBtn.value || !sdk.getGlobalFavorites) return
    let tree: FavoriteTreeNode[] = []
    try { tree = await sdk.getGlobalFavorites() } catch { error.value = t('Your favorites could not be read.'); return }
    const items: Array<{ id: string; label: string; title?: string }> = []
    const walk = (nodes: FavoriteTreeNode[], prefix: string) => {
        for (const n of nodes) {
            if (items.length >= 30) return
            if (n.kind === 'folder') walk(n.children, `${prefix}${n.label} ▸ `)
            else if (n.locations.length === 1 && isFolderPath(n.locations[0])) items.push({ id: n.locations[0], label: `${prefix}${n.label}`.slice(0, 80), title: n.locations[0] })
        }
    }
    walk(tree, '')
    if (!items.length) { error.value = t('No favorite folders yet.'); return }
    const id = await ui.menu(favBtn.value, items, { label: t('Favorites') })
    if (id) { typed.value = id; go(id) }
}

let releaseKeys: (() => void) | null = null
onMounted(() => {
    const el = termEl.value
    if (!el) return
    con.attach(el)
    releaseKeys = con.captureKeys(el)
})
// 2026-12-03: GEM Layer's observeSize (with the widget's box, at the pace the page can take while it resizes)
observeSize(termEl, () => con.fitNow())
observeSize(() => termEl.value?.parentElement, (_s, el) => { width.value = (el as HTMLElement).clientWidth })
onBeforeUnmount(() => {
    releaseKeys?.()
    if (termEl.value) con.detach(termEl.value)
})

defineExpose({ focus: () => con.focus() })
</script>
