// tools/i18n.mjs
//
// NEW (2026-12-29, GEM Layer V3 batch 4): A WIDGET'S WORDS, what its French still needs (README, "Your widget in
// French"). Its words are widgets/<type>/locales/fr.json, { "English": "French" }; the build carries them in its
// index.js (tools/notices.mjs: the definition's `words`), and GEM Layer shows them when French is on.
//
//   npm run i18n -- <type>          the English texts with no French yet, the French no longer used, the French
//                                   missing a {blank} its English has
//   npm run i18n -- <type> --add    also adds the missing ones to locales/fr.json with an empty French (shown in
//                                   English until filled), sorted; creates the file if needed
//   npm run i18n -- --all           every widget (but widgets.skip.json's)
//
// TEXTS FOUND (literals only: t(variable) isn't found; call t on a literal, or keep the English in a marked file)
//   t('…') / tr('…') / words('…')       sdk.i18n()'s t (or your alias tr), words: an English text you translate where shown
//   tn('one', 'other', n)               a plural: the key is the other form; its French { "one": …, "other": … }
//   tc('context', '…')                  the same English with two meanings: the key "context|…"
//   in entry.ts, and in a file marked  // i18n: words (label, hint)
//                                       the strings of the properties GEM Layer shows in your words: name,
//                                       displayName, description, title, summary, label, hint, placeholder, unit,
//                                       buttonLabel, keyLabel, valueLabel, submenuLabel, tooltip (the marker: those you list)
//                                       CHANGED (2026-12-29, Guillaume): not the widget's own name (entry.ts's top
//                                       name and displayName): a widget's name stays as it is in every language
//   and in the shared libraries the widget imports (shared/<lib>/, as `@shared/<lib>` or `../../shared/<lib>/…`):
//                                       NEW (2026-12-30) their texts are the widget's too (a shared component reads
//                                       the widget's own words, through its SDK): each widget that uses one has their
//                                       French in its own fr.json
// A French equal to its English means "the same in French" (a brand, a code): never listed as missing.
// "@gender": { "word": "m" | "f" } is your words' genders (README): kept, never listed.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WIDGETS = path.join(ROOT, 'widgets')
const ENTRY_PROPS = ['name', 'displayName', 'description', 'title', 'summary', 'label', 'hint', 'placeholder', 'unit',
    'buttonLabel', 'keyLabel', 'valueLabel', 'submenuLabel', 'tooltip', 'about', 'reason']   // CHANGED (2026-12-29): + tooltip (a layout's name); (2026-12-30) + about (About ▸ a widget's text, translated whole), reason (a capability's or storage's, shown when GEM Layer asks)

function fail(msg) { console.error(`i18n: ${msg}`); process.exit(1) }

function* sources(dir) {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, d.name)
        if (d.isDirectory()) { if (!['node_modules', 'tests', 'preview', 'locales', 'skins', 'theme-skins', 'skin-assets'].includes(d.name)) yield* sources(p) }
        else if (/\.(ts|vue|js|mjs)$/.test(d.name) && !/\.(test|spec)\.\w+$/.test(d.name)) yield p
    }
}

// A quoted string whose quote is capture group <n> (its text is group n + 1)
const q = n => `(['"\\x60])((?:\\\\.|(?!\\${n})[^\\\\])*)\\${n}`
const unescape = s => s.replace(/\r\n?/g, '\n').replace(/\\(.)/g, (_, c) => c === 'n' ? '\n' : c === 't' ? '\t' : c)   // FIXED (2026-12-29): one pass ("\\name" stays \name); (2026-12-30) a CRLF file's line breaks are \n, as JS reads them
const blanks = s => new Set([...String(s).matchAll(/\{(\w+)[}?]/g)].map(m => m[1]))

/** The English texts of widgets/<type>/ (text -> first file). */
export function widgetTexts(dir) {
    const keys = new Map()
    const note = (k, f) => { if (k && !k.includes('${') && !keys.has(k)) keys.set(k, path.relative(dir, f).split(path.sep).join('/')) }
    // NEW (2026-12-30): its files, then the shared libraries' it imports
    const own = [...sources(dir)]
    // CHANGED (2026-12-31): only what an import names (`from '@shared/x'`, `import('../../shared/x/…')`): a path in a
    // comment or a string (GEM Cutter's) isn't an import
    const libs = new Set(own.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/\b(?:from|import)\s*\(?\s*['"](?:@shared\/|(?:\.\.\/)+shared\/)([\w-]+)/g)].map(m => m[1])))
    const files = [...own, ...[...libs].flatMap(lib => { const d = path.join(ROOT, 'shared', lib); return fs.existsSync(d) ? [...sources(d)] : [] })]
    for (const f of files) {
        const raw = fs.readFileSync(f, 'utf8')
        // FIXED (2026-12-31): a comment's "* " or "*/" line only: a text's markdown line ("**GEM YT mode** …", GEM YT's
        // About) isn't a comment
        const text = raw.split('\n').filter(l => !/^\s*(\/\/|\*(?=\s|\/|$)|\/\*)/.test(l)).join('\n')
        for (const m of text.matchAll(new RegExp(String.raw`\b(?:t|tr|words)\(\s*` + q(1), 'g'))) note(unescape(m[2]), f)
        for (const m of text.matchAll(new RegExp(String.raw`\btc\(\s*` + q(1) + String.raw`\s*,\s*` + q(3), 'g')))
            note(`${unescape(m[2])}|${unescape(m[4])}`, f)
        for (const m of text.matchAll(new RegExp(String.raw`\btn\(\s*` + q(1) + String.raw`\s*,\s*` + q(3), 'g')))
            note(unescape(m[4]), f)
        const marked = /\/\/ i18n: words \(([^)]*)\)/.exec(raw)
        const props = path.basename(f) === 'entry.ts' ? ENTRY_PROPS
            : marked ? marked[1].split(',').map(s => s.trim()).filter(Boolean) : []
        for (const prop of props)
            for (const m of text.matchAll(new RegExp(String.raw`(?<![\w.])${prop}:\s*` + q(1), 'g'))) {
                // The widget's own name: entry.ts's displayName, and its name at the definition's top level (4 spaces in)
                if (path.basename(f) === 'entry.ts' && (prop === 'displayName' || (prop === 'name' && /\n {4}$/.test(text.slice(0, m.index))))) continue
                note(unescape(m[2]), f)
            }
    }
    return keys
}

function readWords(file) {
    if (!fs.existsSync(file)) return {}
    try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) }
    catch (err) { fail(`${path.relative(ROOT, file)} isn't JSON: ${err.message}`) }
}

function writeWords(file, words) {
    const sorted = Object.fromEntries(Object.entries(words).sort(([a], [b]) => a.toLowerCase().localeCompare(b.toLowerCase())))
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(sorted, null, 2).replace(/\n/g, '\r\n') + '\r\n', 'utf8')
}

const filled = v => typeof v === 'string' ? v !== '' : !!(v && typeof v === 'object' && (v.one || v.other))

function check(type, add) {
    const dir = path.join(WIDGETS, type)
    if (!fs.existsSync(path.join(dir, 'entry.ts'))) fail(`no widget "${type}" (widgets/${type}/entry.ts).`)
    const file = path.join(dir, 'locales', 'fr.json')
    const keys = widgetTexts(dir)
    const fr = readWords(file)
    const missing = [...keys.keys()].filter(k => !filled(fr[k]))
    const unused = Object.keys(fr).filter(k => !k.startsWith('@') && !keys.has(k))
    const holes = Object.entries(fr).filter(([k, v]) => !k.startsWith('@') && filled(v)).flatMap(([k, v]) => {
        const want = blanks(k.includes('|') ? k.slice(k.indexOf('|') + 1) : k)
        const forms = typeof v === 'string' ? [v] : [v.one, v.other].filter(Boolean)
        return forms.flatMap(f => { const have = blanks(f); return [...want].filter(b => !have.has(b) && !(b === 'count' && f === v.one)).map(b => [k, b]) })
    })
    console.log(`${type}: ${keys.size} texts, ${Object.keys(fr).filter(k => !k.startsWith('@')).length} in locales/fr.json`)
    if (missing.length) { console.log(`  no French yet (${missing.length}):`); for (const k of missing) console.log(`    ${JSON.stringify(k)}   ${keys.get(k)}`) }
    if (unused.length) { console.log(`  French no longer used (${unused.length}):`); for (const k of unused) console.log(`    ${JSON.stringify(k)}`) }
    if (holes.length) { console.log(`  French missing a blank (${holes.length}):`); for (const [k, b] of holes) console.log(`    ${JSON.stringify(k)}: {${b}}`) }
    if (add && missing.length) {
        for (const k of missing) if (!(k in fr)) fr[k] = ''
        writeWords(file, fr)
        console.log(`  added ${missing.filter(k => fr[k] === '').length} to widgets/${type}/locales/fr.json (empty: shown in English until filled)`)
    }
    return missing.length + holes.length
}

const args = process.argv.slice(2)
const add = args.includes('--add')
let types = args.filter(a => !a.startsWith('--'))
if (args.includes('--all')) {
    const skip = (() => { try { const s = JSON.parse(fs.readFileSync(path.join(ROOT, 'widgets.skip.json'), 'utf8')); return new Set(Object.values(s).flat()) } catch { return new Set() } })()
    types = fs.readdirSync(WIDGETS).filter(t => fs.existsSync(path.join(WIDGETS, t, 'entry.ts')) && !skip.has(t))
}
if (!types.length) fail('which widget? npm run i18n -- <type> [--add], or --all')
let open = 0
for (const t of types) open += check(t, add)
process.exitCode = 0   // a list to work through, not a failure
if (types.length > 1) console.log(`\n${open} to do in ${types.length} widgets`)
