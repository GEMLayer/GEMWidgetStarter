<!-- widgets/gem-cutter/Problems.vue -->
<!-- GEM CUTTER 0.1: the last build's errors and warnings; a click opens the file at the line. The packaging rules found, explained once each. -->
<!-- 0.2.1: TypeScript's problems in the file shown, as you type (lang.ts), after the build's. -->
<!-- 0.2.3: a problem's text can be selected; ⧉ copies it (right-click: Copy, Copy all). -->
<!-- 0.2.4: a missing npm package (the build's, TypeScript's "Cannot find module"): ＋ Add <name> runs npm (Packages shows it). -->
<!-- 0.2.10: Check all files (the toolbar; Checks ▾ chooses which) and its problems by file (All files). -->
<!-- 0.2.12: Prettier among the checks; how many files / folders are left out of Check all. -->
<!-- 0.2.13: a run's problems in a file edited since are hidden (a line says how many) until it runs again. -->
<!-- 0.4.0: ESLint (the project's own, GEM Layer's Node tools): ◆ Lint (every file, saved), Lint on save, Set up ESLint
     when the project has none; its problems end with "· ESLint <rule>". -->
<template>
    <div class="gcut-problems">
    <div class="gcut-ptools">
        <template v-if="s.checked.running">
            <span class="gcut-busy"><span class="gcut-spin" />{{ t('Checking {done} / {total}…', { done: s.checked.done + 1, total: s.checked.total }) }}</span>
            <button type="button" class="gcut-ib" :title="t('Stop checking')" @click="clearChecked(project)">{{ t('Stop') }}</button>
        </template>
        <button v-else type="button" class="gcut-ib" :title="t('Checks every .ts / .js / .vue file of the project')" @click="checkAll(project)">✓ {{ t('Check all files') }}</button>
        <button type="button" class="gcut-ib" :title="t('Which checks Check all files runs')" @click="chooseChecks($event)">{{ t('Checks') }} ▾</button>
        <!-- 0.4.0: ESLint -->
        <button v-if="canLint" type="button" class="gcut-ib" :disabled="s.checked.running || s.eslint.state === 'running'"
                v-gem-tooltip="{ content: t('Lint'), detail: t('The project\'s own ESLint on every file (as saved). It runs the project\'s code: GEM Layer asks you once.') }"
                @click="lintAll(project)">◆ {{ t('Lint') }}</button>
        <label v-if="canLint" class="gcut-ib gcut-plint" v-gem-tooltip="{ content: t('Lint on save'), detail: t('ESLint checks each file you save (its problems in All files).') }">
            <input v-model="s.lintOnSave" type="checkbox"> {{ t('on save') }}
        </label>
        <button v-if="s.eslint.state === 'missing' || s.eslint.state === 'no-config'" type="button" class="gcut-ib" :disabled="s.pkg.busy"
                v-gem-tooltip="{ content: t('Set up ESLint'), detail: s.eslint.note || t('Adds ESLint to the project (npm, devDependencies) and writes a basic eslint.config.mjs (asked first).') }"
                @click="project.setupEslint()">{{ t('Set up ESLint') }}</button>
        <span v-else-if="s.eslint.state === 'running'" class="gcut-busy"><span class="gcut-spin" />ESLint…</span>
        <span v-else-if="s.eslint.state === 'needs-grant' || s.eslint.state === 'failed'" class="gcut-pskip" v-gem-tooltip="s.eslint.note">{{ s.eslint.state === 'needs-grant' ? t('ESLint: not allowed yet') : t("ESLint: didn't run") }}</span>
        <span v-if="s.checkSkip.length" class="gcut-pskip" :title="`${t('Left out of Check all (the Explorer\'s right-click ▸ Include in Check all):')}\n${s.checkSkip.join('\n')}`">{{ t('{count} left out', { count: s.checkSkip.length }) }}</span>
        <span class="gcut-pgrow" />
        <button v-if="!s.checked.running && s.checked.at" type="button" class="gcut-ib" :title="t('Clear the All files list')" @click="clearChecked(project)">{{ t('Clear') }}</button>
    </div>
    <div class="gcut-list">
        <div v-if="!errs.length && !warns.length && !stale && !typed.length && !s.checked.files.length && !s.checked.running" class="gcut-empty">{{ s.build || s.lastOkAt ? t('No problems.') : t('Run the project to see its problems.') }}</div>
        <div v-for="(p, i) in errs" :key="'e' + i" class="gcut-prob" data-gem-skin="row" :class="'err'" role="button" tabindex="0" @click="go(p)" @keydown.enter="go(p)" @contextmenu.prevent="menu($event, p)">
            <span class="gcut-pi">✘</span><span class="gcut-pt">{{ p.text }}</span><span class="gcut-pw">{{ where(p) }}</span>
            <button v-if="pkgOf(p)" type="button" class="gcut-ib gcut-padd" :disabled="s.pkg.busy" :title="t('npm: add {name} to the project (GEM Layer asks first)', { name: pkgOf(p) })" @click.stop="project.addPackage(pkgOf(p)!)">＋ {{ t('Add {name}', { name: pkgOf(p) }) }}</button>
            <button type="button" class="gcut-ib gcut-pcopy" :title="t('Copy this problem')" @click.stop="copy([p])">⧉</button>
        </div>
        <div v-for="(p, i) in warns" :key="'w' + i" class="gcut-prob" data-gem-skin="row" :class="'warn'" role="button" tabindex="0" @click="go(p)" @keydown.enter="go(p)" @contextmenu.prevent="menu($event, p)">
            <span class="gcut-pi">▲</span><span class="gcut-pt">{{ p.text }}</span><span class="gcut-pw">{{ where(p) }}</span>
            <button v-if="pkgOf(p)" type="button" class="gcut-ib gcut-padd" :disabled="s.pkg.busy" :title="t('npm: add {name} to the project (GEM Layer asks first)', { name: pkgOf(p) })" @click.stop="project.addPackage(pkgOf(p)!)">＋ {{ t('Add {name}', { name: pkgOf(p) }) }}</button>
            <button type="button" class="gcut-ib gcut-pcopy" :title="t('Copy this problem')" @click.stop="copy([p])">⧉</button>
        </div>
        <div v-if="stale" class="gcut-prob-head" :title="t('Run (or save) to build again')">{{ tn('{count} problem from the last run hidden: its file was edited since (Run or save to check again).', '{count} problems from the last run hidden: their files were edited since (Run or save to check again).', stale) }}</div>
        <p v-for="(n, i) in s.notes" :key="'n' + i" class="gcut-note">{{ n }}</p>
        <div v-if="s.types === 'loading'" class="gcut-prob-head">{{ t('TypeScript is loading (once per GEM Layer run)…') }}</div>
        <div v-if="s.typesNote" class="gcut-prob-head gcut-busy"><span class="gcut-spin" />{{ s.typesNote }}</div>
        <template v-if="typed.length">
            <div class="gcut-prob-head">{{ t('As you type (TypeScript): {file}', { file: s.typeProblems.path }) }}</div>
        <div v-for="(p, i) in typed" :key="'t' + i" class="gcut-prob" data-gem-skin="row" :class="p.rule === 'error' ? 'err' : 'warn'" role="button" tabindex="0" @click="go(p)" @keydown.enter="go(p)" @contextmenu.prevent="menu($event, p)">
            <span class="gcut-pi">{{ p.rule === 'error' ? '✘' : '▲' }}</span><span class="gcut-pt">{{ p.text }}</span><span class="gcut-pw">{{ where(p) }}</span>
            <button v-if="pkgOf(p)" type="button" class="gcut-ib gcut-padd" :disabled="s.pkg.busy" :title="t('npm: add {name} to the project (GEM Layer asks first)', { name: pkgOf(p) })" @click.stop="project.addPackage(pkgOf(p)!)">＋ {{ t('Add {name}', { name: pkgOf(p) }) }}</button>
            <button type="button" class="gcut-ib gcut-pcopy" :title="t('Copy this problem')" @click.stop="copy([p])">⧉</button>
        </div>
        </template>
        <template v-if="s.checked.files.length">
            <div class="gcut-prob-head">{{ t('All files ({count} with problems, {time})', { count: s.checked.files.length, time: when }) }}</div>
            <template v-for="f in s.checked.files" :key="'f' + f.path">
                <div class="gcut-pfile" :title="f.path">{{ f.path }} <span class="gcut-pcount">{{ f.items.length }}</span></div>
                <div v-for="(p, i) in f.items" :key="f.path + i" class="gcut-prob" data-gem-skin="row" :class="p.rule === 'error' ? 'err' : 'warn'" role="button" tabindex="0" @click="go(p)" @keydown.enter="go(p)" @contextmenu.prevent="menu($event, p)">
                    <span class="gcut-pi">{{ p.rule === 'error' ? '✘' : '▲' }}</span><span class="gcut-pt">{{ p.text }}</span><span class="gcut-pw">{{ p.line }}:{{ p.column }}</span>
                    <button v-if="pkgOf(p)" type="button" class="gcut-ib gcut-padd" :disabled="s.pkg.busy" :title="t('npm: add {name} to the project (GEM Layer asks first)', { name: pkgOf(p) })" @click.stop="project.addPackage(pkgOf(p)!)">＋ {{ t('Add {name}', { name: pkgOf(p) }) }}</button>
                    <button type="button" class="gcut-ib gcut-pcopy" :title="t('Copy this problem')" @click.stop="copy([p])">⧉</button>
                </div>
            </template>
        </template>
        <div v-else-if="s.checked.at && !s.checked.running" class="gcut-prob-head">{{ t('All files: no problems ({time}).', { time: when }) }}</div>
    </div>
    </div>
</template>

<script setup lang="ts">
import { t, tn, time } from './words'   // NEW (0.10.1, GEM Layer's V3)
import { computed, inject } from 'vue'
import type { DevProblem, WidgetSdk } from 'gem/widgets'
import { packageOf, type Project } from './project'
import { CHECKS, checkAll, clearChecked, lintAll } from './checks'

const props = defineProps<{ project: Project }>()
const s = props.project.state
// 0.4.0: ESLint can run (a GEM Layer with it, a project folder)
const canLint = computed(() => !!props.project.dev?.lint && !!s.folder)
// The file shown's, while it's still a file of the project
// 0.2.13: the last build's problems, those in files edited since left out (counted)
const errs = computed(() => s.errors.filter(p => !props.project.isStale(p)))
const warns = computed(() => s.warnings.filter(p => !props.project.isStale(p)))
const stale = computed(() => s.errors.length + s.warnings.length - errs.value.length - warns.value.length)
const typed = computed(() => (props.project.file(s.typeProblems.path) ? s.typeProblems.items : []))
const where = (p: DevProblem) => (p.file ? `${p.file}:${p.line}:${p.column}` : '')
function go(p: DevProblem) {
    // Selecting a problem's text (to copy it) isn't a click on it
    if (String(window.getSelection?.() ?? '').length) return
    if (p.file && props.project.file(p.file)) props.project.open(p.file, { line: p.line, column: p.column })
}

// 0.2.4: the npm package a problem asks for (only in a folder project, with a GEM Layer that has npm)
// 0.2.7: a build's problem is the last build's: its import must still be in the file (renamed since: no button)
function pkgOf(p: DevProblem): string | null {
    if (!s.folder || !props.project.dev?.packages) return null
    const build = /^"([^"]+)": an npm package/.exec(p.text)
    const m = build ?? /^Cannot find module '([^']+)'/.exec(p.text)
    if (!m) return null
    if (build) {
        const text = props.project.file(p.file)?.text ?? ''
        if (!text.includes(`'${m[1]}'`) && !text.includes(`"${m[1]}"`)) return null
    }
    return packageOf(m[1])
}

// 0.2.3: copy one, or all
const sdk = inject<WidgetSdk>('widgetSdk')!
const line = (p: DevProblem) => (where(p) ? `${where(p)}: ${p.text}` : p.text)
async function copy(list: DevProblem[]) {
    try {
        await sdk.clipboardSetText?.(list.map(line).join('\n'))
        props.project.say(list.length === 1 ? t('Problem copied.') : t('{count} problems copied.', { count: list.length }))
    } catch (err) {
        props.project.say(t('Not copied: {error}', { error: String((err as Error)?.message ?? err) }), false)
    }
}
async function menu(e: MouseEvent, p: DevProblem) {
    const all = [...errs.value, ...warns.value, ...typed.value, ...s.checked.files.flatMap(f => f.items)]
    const id = await sdk.ui?.().menu(e, [{ id: 'copy', label: t('Copy') }, { id: 'all', label: t('Copy all ({count})', { count: all.length }) }], { label: t('Problem') })
    if (id === 'copy') void copy([p])
    else if (id === 'all') void copy(all)
}

// 0.2.10: when the list was made; which checks run (ESLint, Prettier: shown, not yet chosen)
const when = computed(() => (s.checked.at ? time(s.checked.at, { hour: '2-digit', minute: '2-digit' }) : ''))   // 0.10.1: as GEM Layer's language writes it
async function chooseChecks(e: MouseEvent) {
    const items = CHECKS.map(c => {
        const why = c.unavailable(props.project)
        return { id: c.id, label: `${s.checks.includes(c.id) && !why ? '✓ ' : '　'}${t(c.label)}${why ? ` ${t('(coming)')}` : ''}`, disabled: !!why, title: why ?? undefined }
    })
    const id = await sdk.ui?.().menu(e, items, { label: t('Checks') })
    if (!id) return
    s.checks = s.checks.includes(id) ? s.checks.filter(c => c !== id) : [...s.checks, id]
}
</script>
