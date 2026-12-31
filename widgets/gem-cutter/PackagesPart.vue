<!-- widgets/gem-cutter/PackagesPart.vue -->
<!--
    GEM CUTTER 0.2.0: NPM PACKAGES (＋ Part ▸ Packages). What package.json lists, with Remove; Add (a name, or
    name@version, several separated by spaces); Install all (what package.json lists, e.g. after a git clone). npm is
    the one of Node.js on the computer (sdk.dev().packages: GEM Layer asks first; install scripts never run). Their code
    is bundled into the widget when it builds (build's packagesFrom); their licences go into its notices.
    0.2.3: a moving bar and the seconds while npm works (it says nothing until it's done; its output follows).
    0.2.4: npm runs in the project (project.packagesOp), so Problems' "＋ Add date-fns" uses it too; this part shows it.
    0.2.19: npm's output comes while it works (GEM Layer's Node tools' runner); Cancel stops it at once.
    0.3.0: in a workspace, npm works in its root (its package.json, its node_modules): the line under the versions says so.
-->
<template>
    <div class="gcut-pkgs">
        <div v-if="!project.state.folder" class="gcut-empty">{{ t('Packages need a project folder (New ▾ or Open a folder…).') }}</div>
        <template v-else>
            <div class="gcut-dim gcut-pkgs-node">{{ nodeLine }}</div>
            <div v-if="project.state.workspace" class="gcut-dim gcut-pkgs-node" :title="project.state.workspace">{{ t("The workspace's packages (the package.json of {folder}): its widgets share them.", { folder: project.state.workspace }) }}</div>
            <div class="gcut-search-bar">
                <input v-model="names" class="gcut-search-in" spellcheck="false" :placeholder="t('date-fns   or   chart.js@4   (several: spaces)')"
                       :disabled="pkg.busy || !npmOk" @keydown.enter="add">
                <button type="button" class="gcut-btn" :disabled="pkg.busy || !npmOk || !names.trim()" @click="add">{{ t('Add') }}</button>
            </div>
            <div class="gcut-list gcut-pkgs-list">
                <div v-if="!deps.length" class="gcut-empty">{{ around(t('No package yet. Add one above; then import it in your code: {code}.'), 'code')[0] }}<code>import {{ '{' }} format {{ '}' }} from 'date-fns'</code>{{ around(t('No package yet. Add one above; then import it in your code: {code}.'), 'code')[1] }}</div>
                <div v-for="d in deps" :key="d.name" class="gcut-pkg-row" data-gem-skin="row">
                    <b>{{ d.name }}</b><span class="gcut-dim">{{ d.range }}</span><span v-if="d.dev" class="gcut-dim">(dev)</span>
                    <span class="gcut-grow" />
                    <button type="button" class="gcut-ib" :title="t('Remove it (npm uninstall)')" :disabled="pkg.busy || !npmOk" @click="remove(d.name)">✕</button>
                </div>
            </div>
            <div class="gcut-search-bar">
                <button type="button" class="gcut-btn" :disabled="pkg.busy || !npmOk || !deps.length" :title="t('npm install: what package.json lists')" @click="installAll">{{ t('Install all') }}</button>
                <span class="gcut-grow" />
                <span class="gcut-dim">{{ pkg.busy ? `${pkg.doing}… ${elapsed} s` : '' }}</span>
                <button v-if="pkg.busy" type="button" class="gcut-btn" :title="t('Stop npm now')" @click="project.cancelPackages()">{{ t('Cancel') }}</button>
            </div>
            <!-- a bar that moves while npm works (it can stay quiet for a while) -->
            <div v-if="pkg.busy" class="gcut-pkgs-bar" role="progressbar" :aria-label="pkg.doing"><span /></div>
            <pre v-if="pkg.output" ref="out" class="gcut-pkgs-out">{{ pkg.output }}</pre>
        </template>
    </div>
</template>

<script setup lang="ts">
import { around, t } from './words'   // NEW (0.10.0, GEM Layer's V3)
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Project } from './project'

const props = defineProps<{ project: Project }>()
const pkg = props.project.state.pkg
const names = ref('')
const elapsed = ref(0)
let tick = 0
const node = ref<{ ok: boolean; node?: string; npm?: string; error?: string } | null>(null)
const npmOk = computed(() => !!node.value?.ok)
const nodeLine = computed(() => !node.value ? t('Looking for Node.js…')
    : node.value.ok ? t('npm {npm} (Node.js {node}): packages come from the npm registry; their install scripts never run.', { npm: node.value.npm, node: node.value.node })
        : node.value.error ?? t('Node.js was not found.'))

onMounted(async () => {
    const dev = props.project.dev
    if (!dev?.packages) { node.value = { ok: false, error: t('This GEM Layer has no npm packages yet.') }; return }
    const r = await dev.packages('version')
    node.value = r.ok ? { ok: true, node: r.node, npm: r.npm } : { ok: false, error: r.error }
})

// The seconds while npm works (here or started from Problems)
function count() {
    window.clearInterval(tick)
    if (!pkg.busy) return
    const at = () => { elapsed.value = Math.max(0, Math.round((Date.now() - pkg.started) / 1000)) }
    at()
    tick = window.setInterval(at, 500)
}
watch(() => pkg.busy, count, { immediate: true })

// 0.2.19: the output follows npm while it works (unless the user scrolled up to read)
const out = ref<HTMLElement | null>(null)
watch(() => pkg.output, async () => {
    const el = out.value
    if (!el || !pkg.busy) return
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 24
    await nextTick()
    if (atEnd) el.scrollTop = el.scrollHeight
})
onBeforeUnmount(() => window.clearInterval(tick))

/** package.json's dependencies (and devDependencies), as GEM Cutter has it. */
const deps = computed(() => {
    const text = props.project.packageJsonText()   // 0.3.0: the workspace's in a workspace
    if (!text) return []
    try {
        const p = JSON.parse(text)
        const list = (o: unknown, dev: boolean) => Object.entries((o && typeof o === 'object' ? o : {}) as Record<string, unknown>)
            .map(([name, range]) => ({ name, range: String(range), dev }))
        return [...list(p.dependencies, false), ...list(p.devDependencies, true)].sort((a, b) => a.name.localeCompare(b.name))
    } catch {
        return []
    }
})

function add() {
    const list = names.value.split(/[\s,]+/).map(n => n.trim()).filter(Boolean)
    if (!list.length) return
    names.value = ''
    void props.project.packagesOp('add', list)
}
const remove = (name: string) => void props.project.packagesOp('remove', [name])
const installAll = () => void props.project.packagesOp('install')
</script>
