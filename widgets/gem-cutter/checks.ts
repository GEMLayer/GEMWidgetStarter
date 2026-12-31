// widgets/gem-cutter/checks.ts
//
// GEM CUTTER 0.2.10: CHECK ALL FILES. The project's files checked one after the other (a frame between two: the page
// keeps drawing), their problems listed in Problems by file ("All files"). The checks are a list the user chooses
// from (Problems' Checks ▾); each takes a file and gives its problems.
// 0.2.12: Prettier (formatting: pretty.ts) is one of them; ESLint (the project's own, through Node) is next. A file
// or a folder is checked from the Explorer's right-click (Check: its entries replace the list's), and can be left
// out of Check all (Leave out of Check all: kept with the project).
import { num, t, tn, words } from './words'   // NEW (0.10.0, GEM Layer's V3)
import type { DevProblem } from 'gem/widgets'
import type { Project } from './project'
import { languageFor, TS_FILE } from './lang'
import { prettyFor, SUPPORTED } from './pretty'
import { GUIDE_FILES } from './templates'

export type CheckId = 'typescript' | 'prettier' | 'eslint'
export type Check = {
    id: CheckId
    label: string
    /** Why it can't run (yet); null: it can. */
    unavailable(project: Project): string | null
    /** The files it looks at. */
    handles(path: string): boolean
    /** <path>'s problems (null: not checked: not ready). */
    run(project: Project, path: string): Promise<DevProblem[] | null>
    /** 0.4.0: once before a run over <paths> (ESLint: one run for them all). */
    prepare?(project: Project, paths: string[]): Promise<void>
}

// 0.4.0: ESLint's last run over a Check (all files, or the Explorer's): its problems by file
let eslintFound: Map<string, DevProblem[]> | null = null

export const CHECKS: Check[] = [
    {
        id: 'typescript',
        label: words('TypeScript (types, syntax)'),   // 0.10.0: words, t(label) where shown
        unavailable: p => (p.dev?.language ? null : t('This GEM Layer has no TypeScript.')),
        handles: path => TS_FILE.test(path),
        run: (p, path) => languageFor(p).problemsOfFile(path),
    },
    {
        id: 'prettier',
        label: words('Prettier (formatting)'),
        unavailable: p => (prettyFor(p).available() ? null : t('This GEM Layer has no Prettier (GEM Layer 2026-11-08 or later).')),
        handles: path => SUPPORTED.test(path),
        run: (p, path) => prettyFor(p).problemsOfFile(path),
    },
    {
        // 0.4.0: the project's own ESLint (its folder's, or its workspace's), run by GEM Layer's Node tools on the saved
        // files (one run for the whole check)
        id: 'eslint',
        label: words("ESLint (the project's rules, saved files)"),
        unavailable: p => (p.dev?.lint ? (p.state.folder ? null : t('ESLint needs a project folder.')) : t("This GEM Layer can't run ESLint (GEM Layer 2026-11-15 or later).")),
        handles: path => TS_FILE.test(path),
        prepare: async (p, paths) => { eslintFound = await p.lint(paths, true) },
        run: async (_p, path) => eslintFound?.get(path) ?? [],
    },
]

/** The checks chosen that can run (0.4.0: only <only> when given: Lint). */
export const chosenChecks = (project: Project, only?: CheckId[]) => CHECKS.filter(c => (only ? only.includes(c.id) : project.state.checks.includes(c.id)) && !c.unavailable(project))

/** A file Check all may look at: the project's own text (not node_modules', not the guide's, not GEM Cutter's). */
const ownText = (project: Project, path: string) => {
    const f = project.file(path)
    return !!f && f.base64 === undefined && !path.startsWith('node_modules/') && !GUIDE_FILES.has(path) && !path.startsWith('__cutter__/') && path !== 'package-lock.json'
}
/** 0.2.12: left out of Check all (the path, or a folder above it). */
export const isSkipped = (project: Project, path: string) => project.state.checkSkip.some(p => path === p || path.startsWith(`${p}/`))

/** The files Check all goes through: those a chosen check handles, not left out. */
export function checkedFiles(project: Project): string[] {
    const chosen = chosenChecks(project)
    return project.state.files
        .map(f => f.path)
        .filter(p => ownText(project, p) && !isSkipped(project, p) && chosen.some(c => c.handles(p)))
        .sort()
}

/** 0.2.12: the files under <paths> (files, or folders) a chosen check handles (left out or not: asked for). */
export function filesUnder(project: Project, paths: string[], only?: CheckId[]): string[] {
    const chosen = chosenChecks(project, only)
    const under = (p: string) => paths.some(r => p === r || p.startsWith(`${r}/`))
    return project.state.files.map(f => f.path).filter(p => under(p) && ownText(project, p) && chosen.some(c => c.handles(p))).sort()
}

let running = 0
/** Checks every file with the chosen checks; Problems shows the progress, then the problems by file. */
export function checkAll(project: Project): Promise<void> {
    return runChecks(project, checkedFiles(project), false)
}
/** 0.2.12: checks these files and folders (the Explorer's Check); their entries replace the list's. */
export function checkPaths(project: Project, paths: string[], only?: CheckId[]): Promise<void> {
    return runChecks(project, filesUnder(project, paths, only), true, only)
}
/** 0.4.0: ESLint on every file Check all looks at (Problems ▸ Lint), whatever the checks chosen. */
export function lintAll(project: Project): Promise<void> {
    const files = project.state.files.map(f => f.path).filter(p => ownText(project, p) && !isSkipped(project, p) && TS_FILE.test(p)).sort()
    return runChecks(project, files, false, ['eslint'])
}

async function runChecks(project: Project, paths: string[], merge: boolean, only?: CheckId[]): Promise<void> {
    const s = project.state
    const run = ++running
    const chosen = chosenChecks(project, only)
    if (!chosen.length) { project.say(t('No check to run: choose one in Problems ▸ Checks ▾.'), false); return }
    if (!paths.length) { project.say(t('Nothing to check there (no file the chosen checks look at).'), false); return }
    const kept = merge ? s.checked.files.filter(f => !paths.includes(f.path)) : []
    const started = Date.now()
    s.checked = { running: true, done: 0, total: paths.length, at: 0, files: kept }
    // 0.4.0: a check that runs once for all (ESLint)
    eslintFound = null
    for (const c of chosen) if (c.prepare) await c.prepare(project, paths.filter(p => c.handles(p)))
    if (run !== running) return
    // ESLint alone (Lint) that didn't run: said, nothing listed as "no problems"
    if (only?.length === 1 && only[0] === 'eslint' && s.eslint.state !== 'ready') {
        s.checked = { running: false, done: 0, total: 0, at: kept.length ? Date.now() : 0, files: kept }
        project.say(s.eslint.note || t("ESLint didn't run."), false)
        return
    }
    const files: { path: string; items: DevProblem[] }[] = []
    for (const [i, path] of paths.entries()) {
        if (run !== running) return
        s.checked.done = i
        // A frame between two files (and a wait while a check gets ready: the packages' types, Prettier loading)
        await new Promise<void>(res => requestAnimationFrame(() => window.setTimeout(res, 0)))
        const items: DevProblem[] = []
        for (const c of chosen) {
            if (!c.handles(path)) continue
            let found = await c.run(project, path)
            for (let tries = 0; found === null && tries < 100 && run === running; tries++) {
                await new Promise(res => window.setTimeout(res, 150))
                found = await c.run(project, path)
            }
            items.push(...(found ?? []).map(p => ({ ...p, rule: p.rule ?? 'warning' })))
        }
        files.push({ path, items })
    }
    if (run !== running) return
    const all = [...kept, ...files.filter(f => f.items.length)].sort((a, b) => a.path.localeCompare(b.path))
    s.checked = { running: false, done: paths.length, total: paths.length, at: Date.now(), files: all }
    const n = files.reduce((a, f) => a + f.items.length, 0)
    const errors = files.reduce((a, f) => a + f.items.filter(p => p.rule === 'error').length, 0)
    // CHANGED (0.10.0): in GEM Layer's language
    const what = paths.length === 1 ? paths[0] : tn('{count} file', '{count} files', paths.length)
    project.say(n
        ? t('Checked {what} in {seconds} s: {errors}, {warnings} (Problems ▸ All files).', {
            what, seconds: num((Date.now() - started) / 1000, 1),
            errors: tn('{count} error', '{count} errors', errors), warnings: tn('{count} warning', '{count} warnings', n - errors) })
        : t('Checked {what}: no problems.', { what }), errors === 0)
}

/** Stops a Check all under way, or clears its list. */
export function clearChecked(project: Project) {
    running++
    project.state.checked = { running: false, done: 0, total: 0, at: 0, files: [] }
}

/** 0.2.12: these files / folders left out of Check all, or back in. */
export function setSkipped(project: Project, paths: string[], skip: boolean) {
    const s = project.state
    // Included again: the entries for these and under them go (a folder above still left out says so)
    const rest = s.checkSkip.filter(p => !paths.some(r => p === r || p.startsWith(`${r}/`)))
    s.checkSkip = skip ? [...rest, ...paths].sort() : rest
    if (skip) s.checked.files = s.checked.files.filter(f => !isSkipped(project, f.path))
    const above = skip ? undefined : rest.find(p => paths.some(r => r.startsWith(`${p}/`)))
    if (above) { project.say(t('{folder} is left out of Check all, with everything in it: include that folder instead.', { folder: above }), false); return }
    // CHANGED (0.10.0): in GEM Layer's language
    const what = paths.length === 1 ? paths[0] : tn('{count} item', '{count} items', paths.length)
    project.say(skip
        ? (paths.length === 1
            ? t('{what} left out of Check all (right-click ▸ Include in Check all brings it back).', { what })
            : t('{what} left out of Check all (right-click ▸ Include in Check all brings them back).', { what }))
        : t('{what} back in Check all.', { what }))
}
