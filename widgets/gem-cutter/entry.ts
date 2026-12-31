// widgets/gem-cutter/entry.ts
//
// GEM CUTTER 0.1.2 (2026-11-07): write, run and try widgets in GEM Layer (claude/plan-2026-11-06-code-playground.md;
// GEM Layer's part: PhotinoVue1/FORGE-SHELL-ADDITIONS.md, forge-1 to forge-4).
//   0.1a: a project (a folder, or a sample in memory), Explorer, the editor (CodeMirror 6), Run and live reload (on
//   save, and when a file changes on disk: an AI editing the folder), the problems on their lines, the console, the
//   preview in a real placement (grid, sidebar, toolbar) or a window, Copy for AI.
//   0.1b: pages of tiles (layout.ts, TileGrid.vue: the hubs' engine), Detach / Attach to… / Move to page… / Close,
//   ＋ Part, ✎ Arrange; kept while away (the lifecycle: the project as a resource cell, its snapshot as data).
//   0.1.2: closing GEM Layer asks about unsaved edits (sdk.ui().setDraft); a sample's unsaved marks kept; the
//   Preview part on another page.
//   0.1c (0.1.3): New ▾ (empty widget, clock sample: a real folder, with AGENTS.md, widgets-sdk.d.ts, tsconfig.json;
//   templates.ts), Widget ▾ Install / Update / Uninstall, the Explorer's right-click (GEM Layer's file menu), and
//   "Open in GEM Cutter" on a folder in GEM Layer's explorer (actions).
//   0.1d (0.1.4): the playground (playground.ts): the toolbar's ⚒ popover, the sidebar's column, the IDE's
//   Playground part; Export .zip… (zip.ts) in place of Copy for AI.
//   0.1.5: ⤢ Full playground (the toolbar's popover, the sidebar): the whole playground in a GEM Cutter window; the
//   result windows titled ("— Result", "— Preview").
//   0.1.6: Ctrl+A / Ctrl+Z / Ctrl+Y in a plain text field (the toolbar's line); the Explorer's New file… / New folder…
//   0.1.7 (layout v2): several previews (preview:n, each its own placement), a finer grid (24 columns, half rows),
//   the sidebar's height and the toolbar's width simulated on a preview (⇕), one highlight colour everywhere.
//   0.1.8: the editor's tabs (right-click menu, pinned, dragged with GEM Layer's sortable, ▾ for those that don't
//   fit, 1–3 rows), the editor's right-click menu, Show in the Explorer.
//   0.1.9: the Explorer's selection (Ctrl / Shift+click), Rename… (smart: the imports follow), Duplicate, Delete;
//   new names by the user's naming pattern; the grid preview resized by hand; a middle-click no longer scrolls.
//   0.1.10: the grid preview is a whole hub (its columns and rows: whole cells); the Explorer shows its selection
//   (a right-click selects); the project's name: the same menu on both clicks.
//   0.1.11: Go to file (Ctrl+P), Find in files (Ctrl+Shift+F, the Search part, Replace all), files dragged into
//   folders (imports follow), a dot on the page holding the editor while files are unsaved; no Rename… for several.
//   0.1.12: Undo (GEM Layer's snackbar) after a rename with its references, a move, a Replace all; the widget moved
//   in the simulated hub (✥).
//   0.2.0: npm packages (＋ Part ▸ Packages: Node's npm, by GEM Layer, install scripts never run; bundled into the
//   widget, their licences in its notices).
//   0.2.1: TypeScript as you type (GEM Layer's, in the page): completions, hovers, problems, go to definition (F12,
//   Ctrl+click), in .ts / .js files and a .vue file's scripts (lang.ts).
//   0.2.2: Tab takes a completion; TypeScript loads with the project (and checks the file shown once ready); Format
//   document (Shift+Alt+F) and Format on save (the editor's right-click), by TypeScript's formatter.
//   0.2.3: problems copied (⧉, right-click, selectable text); types checked again when another file changes
//   (package.json after Add); tooltips on line 1 open below; npm's bar. GEM Layer: no false "left out of the bundle"
//   for an import not used yet.
//   0.2.4: the console's stacks trimmed to the widget's frames (index.js:line:col); a snackbar when a version doesn't
//   build while the last one runs; Problems' "＋ Add <package>"; one problem tooltip at a time.
//   0.2.5: the stacks in the project's lines (the build's source map, smap.ts): Widget.vue:14:9, a link in Output.
//   0.2.6: Rename symbol (F2, every file, a .vue template's expressions too, Undo), Find references (Shift+F12),
//   signature help while typing a call's arguments, auto-imports (another file's export: its import added).
//   0.2.7: TypeScript's underlines follow the edits until checked again (no more an underline lines away); a stale
//   build problem's "＋ Add" hidden once the import changed.
//   0.2.8: the npm packages' own types (pkgtypes.ts: node_modules' .d.ts files, @types too): completions, hovers
//   and errors for date-fns & co.
//   0.2.9: the packages' types prepared a few files at a time between frames (GEM Layer's preparing()), a note with a
//   spinner meanwhile (the editor's corner, Problems), the check once they're ready.
//   0.2.10: Check all files (checks.ts: every .ts / .js / .vue file, Problems ▸ All files; Checks ▾: TypeScript,
//   ESLint and Prettier to come). F2 / Delete on the Explorer's selection (claimed: GEM Layer 2026-11-08).
//   0.2.11: F2 in the Explorer reached Rename symbol (GEM Layer runs the first of a widget's commands on a key):
//   from the Explorer, it's Rename the file (Widget.vue onCommand).
//   0.2.12: Prettier (GEM Layer 2026-11-08: sdk.dev().prettier(); pretty.ts): a check of Check all files, Format with
//   Prettier (the Explorer's right-click, a file or a folder), the formatter of Format document / Format on save (the
//   editor's right-click), the project's .prettierrc read. The Explorer's right-click: Check, Leave out of / Include
//   in Check all. ESLint: next (the project's own, through Node).
//   0.2.13: a .vue file's <script> / <style> Prettier can't read: said (Prettier left it as is and formatted the
//   rest); a run's problems in a file edited since are hidden until it runs again; ⊘ on what's left out of Check all.
//   Next: a .vue template's checks, contributed parts (git) (claude/plan-2026-11-07-forge-0-3.md).
//   Next: focus mode, the Layout lab, npm packages (claude/plan-2026-11-06-code-playground.md).
// Its id must stay 'gem-cutter' (was 'forge' until 2026-12-13): GEM Layer lets the built-in widget of that name build
// widgets, and no other.
import Widget from './Widget.vue'
import { COMMANDS } from './commands'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Layer's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'gem-cutter',
    version: '0.10.2',   // 0.10.2 (2026-12-31): in French, part 3: what the project says on the status line (opening, saving, building, running, installing, npm, renaming and moving files, ESLint's setup, a shared library's rebuild), TypeScript's notes (the packages' types), Go to definition, Rename symbol and Find references. The logs, compilers' messages and the text copied for an AI stay English. 0.10.1 (2026-12-31): in French, part 2: the bar (New, Open a folder, Widget, Run), the pages and ＋ Part, the project's questions (save your changes?, a new file, Rename and its references), Install / Update, the Explorer, Problems, the preview, the editor's tabs and right-click menus. 0.10.0 (2026-12-31): in French when GEM Layer is (V3), part 1: its keys' names, the parts' and pages' names, the tiles' menus, Output, Search, Go to file, Packages, the Terminal part, the playground (popover and part), Check all's messages, the templates' and examples' names (words.ts, locales/fr.json). Compilers', ESLint's and Prettier's messages, the files New project writes and the logs stay English. 0.9.3 (2026-12-29): the sample clock's files no longer say GEM Forge (its old name); its terminal's code names are Cutter's. 0.9.2 (2026-12-16): typings: useGridArrange's pages, own spots and hand-placed items. 0.9.1 (2026-12-16): ✎ Arrange is GEM Layer's (useGridArrange): a tile follows the pointer, the others wait, lean and slide to the closest spot, a dashed outline shows where it lands, Esc cancels; resizing too. 0.9.0 (2026-12-13): GEM Forge is GEM Cutter inside too: every name and text it shows, its comments, its CSS (cutter.css, classes gcut-), its skin colours' group (@colours cutter), its menus' contexts (cutter.file / cutter.folder), its saved pages (view.cutter: a copy's pages start over once) and its playground window; its dock icon orange, like its Run button. 0.8.2 (2026-12-13): its icon in colour where GEM Layer shows app icons (the GEM Dock: GEM Layer's icon colours, data-gem-tile / -main / -accent on icon.svg); the theme's two tones everywhere else. 0.8.1 (2026-12-07): a project's skin files (skins/<file>.skin.css, "@base default;" too) are built with it and written beside their source (skins/<Name>.<type>.gemskin), as the starter's build does, when they change. 0.8.0 (2026-12-07; claude/shell-changes-2026-12-07-forge-skins.md): a project's skins are built as the starter builds them (GEM Layer's build: the <style skin> blocks, the skin manifest, the default skin), and its default skin goes with Run (the preview and its windows wear it) and with Install. 0.7.1 (2026-12-07): where it is and its size come from GEM Layer's context (useGemContext: its place, and its box as of the last resize's end for the narrow layout), no longer the placement prop; at a larger Text size the narrow layout comes sooner. 0.7.0 (2026-12-07; claude/shell-changes-2026-12-07-forge-070.md): GEM Cutter's look is its default skin, as it was (Run, the page tabs, the tiles and their tabs, the rows of the Explorer, Problems, Search and Go to file, the counts, the notes, the console's links, the toolbar's ⚒), its colours on the Skins page and in Customize (the theme's, Run's orange, the problems' red and yellow); its buttons, fields and checkboxes are GEM Layer's controls (a pressed one: Arrange, Match case, a placement). 0.6.8 (2026-12-03): measures itself with GEM Layer's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers). 0.6.7 (2026-11-21): the widget's id is the default export's (items' was read as 'rows', its first menu entry). 0.6.6 (2026-11-18): the editor's colours are GEM Layer's code colours (--gem-code-*: Appearance ▸ Widgets ▸ Code), readable in every theme. 0.6.5 (2026-11-16): typings: a message box's `unsaved` (GEM Layer's question before work in it is dropped). 0.6.4 (2026-11-16): the editor's tabs and the narrow page's tabs are GEM Layer's tab strip (drag, close run, ← / →, Tab rows 1–3 with ▾). 0.6.3 (2026-11-16): the SDK's typings carry the tab kit (useTabStrip, TabItem, <gem-tab-strip>). 0.6.2 (2026-11-15): the preview's debug lines removed (0.5.4's). 0.6.1 (2026-11-15): the terminal moves once when a project opens (not its folder then its workspace's); it steps aside while the page is arranged (it covered the handles). 0.6.0 (2026-11-15): the Terminal part (＋ Part ▸ Terminal): another widget's terminal (GEM Console's), shown by GEM Layer, running as GEM Cutter; it follows the project's folder; "npm output here too". Esc is GEM Forge's (vim, a prompt's own; F6 still leaves). 0.5.5 (2026-11-15): a preview asked while one was opening is no longer dropped (it often didn't appear). 0.5.4 (2026-11-15): one preview opening at a time (two at once each opened one); debug lines when it opens / closes. 0.5.3 (2026-11-15): the preview offers only the placements entry.ts declares (GEM Layer's previewContexts); explorer projects' grid preview is a pane (GEM Layer F5). 0.5.2 (2026-11-15): '?raw' known to TypeScript in every project; a new project gets env.d.ts (the declaration, for other editors). 0.5.1 (2026-11-15): a '?raw' import builds (the file's text: the project's, a library's, or the workspace's); TypeScript's problems no longer stay from a text typed meanwhile. 0.5.0 (2026-11-15): TypeScript works in GEM Layer's developer-tools worker (the language service's answers are Promises): no more pauses. 0.4.0 (2026-11-15): ESLint (Lint, Lint on save, Set up ESLint, Check all's ESLint); rebuilding a shared library's other widgets (asked; Settings). 0.3.2 (2026-11-15): a relative import into the workspace's shared/ builds and type-checks (the library's file). 0.3.1 (2026-11-15): the Explorer's tooltips are GEM Layer's. 0.3.0 (2026-11-15): workspaces: a project in <root>/widgets/<name> gets <root>'s shared libraries (@shared/<name>: built, checked, edited) and packages. 0.2.19 (2026-11-15): npm's output shows while it works, with Cancel (GEM Layer's Node tools' runner). 0.2.18 (2026-11-14): the preview's placement buttons without a label (a tooltip), wrapping. 0.2.17 (2026-11-14): GEM Layer's colours and fonts; tabs and buttons grow with the text. 0.2.16 (2026-11-14): the editor's text follows Text size (textPx); sizes follow Appearance. 0.2.15 (2026-11-14): "Open in GEM Cutter" hidden in GEM Layer's file dialog (a default rule)
                         // 0.2.14 (2026-11-13): New project / a try as a project ask GEM Layer for an empty folder (require)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    displayName: 'GEM Cutter',
    description: 'Write, try and install your own widgets, in GEM Layer. Your AI can edit the files while you watch.',
    category: 'tools',
    icon,   // CHANGED (2026-12-11): a picture the widget ships (was '⚒️')
    instance: 'placement',
    contexts: {
        grid: { minSize: { width: 420, height: 300 }, defaultSize: { width: '100%', height: '100%' } },
        // 0.1d: the playground (a column in the sidebar, a ⚒ button and its popover in the toolbar)
        sidebar: { minHeight: 320, maxHeight: 1400 },
        toolbar: {},
    },
    commands: COMMANDS,
    // GEM Layer's keys the editor needs while you type in it (Save the page, Up one folder elsewhere)
    // 0.2.6: F2 (GEM Layer's Rename in its explorer) is Rename symbol while you type in GEM Cutter
    // 0.2.10: F2 and Delete also for the Explorer's selection while not typing (GEM Layer 2026-11-08)
    // 0.6.0: Esc too, for the Terminal part (vim, a prompt's own Esc)
    keyboard: { claims: ['Ctrl+S', 'Alt+Up', 'Ctrl+P', 'F2', 'Delete', 'Esc'] },

    // 0.6.0: the Terminal part shows a terminal another widget provides (GEM Layer's point: it runs as GEM Cutter)
    consumes: [{ point: 'shell.terminal' }],
    // The Explorer's right-click: GEM Layer's file items (subject 'files') after GEM Cutter's own
    // 0.1.11: several selected in the Explorer (Rename… left out)
    // 0.2.12: Check, Format with Prettier, Leave out of / Include in Check all
    menuStates: [
        { id: 'several', label: 'Several items selected' },
        { id: 'skipped', label: 'Left out of Check all' },
        { id: 'included', label: 'In Check all' },
        { id: 'no-prettier', label: 'No Prettier in this GEM Layer' },
    ],
    // 0.4.0: GEM Cutter's page in Settings
    settings: {
        fields: [
            {
                key: 'rebuildLibraryUsers', type: 'choice', label: 'After you change a shared library', default: 'ask',
                hint: 'The other widgets of the workspace that use it are rebuilt by its build script (npm run build -- --lib <name>): the project\'s own code. The project open in GEM Cutter rebuilds by itself.',
                choices: [
                    { value: 'ask', label: 'Ask whether to rebuild the widgets that use it' },
                    { value: 'always', label: 'Rebuild them' },
                    { value: 'never', label: 'Don\'t rebuild them' },
                ],
            },
            {
                key: 'forgetRebuildChoice', type: 'action', label: 'The answer you asked GEM Cutter to remember', buttonLabel: 'Forget it',
                hint: '"Remember my choice" at the question: forgotten, GEM Cutter asks again (with "Ask" above).',
                showWhen: { key: 'rebuildLibraryUsers', equals: 'ask' },
            },
        ],
    },
    menuContexts: [
        { id: 'cutter.file', label: 'File in GEM Cutter', icon: '◇', subject: 'files' },
        { id: 'cutter.folder', label: 'Folder in GEM Cutter', icon: '▾', subject: 'files' },
    ],
    // 0.1.6: on a folder or the project's name (the Explorer's head)
    menus: {
        items: [
            { id: 'new-file', label: 'New file…', icon: '📄', contexts: ['cutter.folder'] },
            { id: 'new-folder', label: 'New folder…', icon: '📁', contexts: ['cutter.folder'] },
            // 0.1.9: a file (or several selected)
            { id: 'rename', label: 'Rename…', icon: '✎', contexts: ['cutter.file'], hideWhen: ['several'] },
            { id: 'duplicate', label: 'Duplicate', icon: '⧉', contexts: ['cutter.file'] },
            { id: 'delete', label: 'Delete', icon: '🗑', contexts: ['cutter.file', 'cutter.folder'] },
            // 0.2.12: the checks chosen (Problems ▸ Checks ▾) on these; Prettier on these; Check all without them
            { id: 'check', label: 'Check', icon: '✓', contexts: ['cutter.file', 'cutter.folder'] },
            // 0.4.0: the project's own ESLint on these
            { id: 'lint', label: 'Lint with ESLint', icon: '◆', contexts: ['cutter.file', 'cutter.folder'] },
            { id: 'format-prettier', label: 'Format with Prettier', icon: '✨', contexts: ['cutter.file', 'cutter.folder'], hideWhen: ['no-prettier'] },
            { id: 'skip-checks', label: 'Leave out of Check all', icon: '⊘', contexts: ['cutter.file', 'cutter.folder'], hideWhen: ['skipped'] },
            { id: 'unskip-checks', label: 'Include in Check all', icon: '⊕', contexts: ['cutter.file', 'cutter.folder'], hideWhen: ['included'] },
        ],
    },
    // A folder in GEM Layer's explorer (or the folder shown) ▸ Open in GEM Cutter (Widget.vue onWidgetAction)
    actions: [{
        id: 'open-project',
        label: 'Open in GEM Cutter',
        accepts: { contexts: ['folder', 'background'], kinds: 'folders', count: { max: 1 } },
        // 0.2.15: not offered in GEM Layer's file dialog by default (the user can show it: sys:context-menus)
        contextMenu: { label: 'Open in GEM Cutter', icon: '⚒️', hideWhen: ['place:dialog'] },
    }],
    capabilities: [
        { cap: 'Develop', reason: 'Builds the widgets you write into widgets GEM Layer can run (nothing runs while it builds).' },
        { cap: 'Read', reason: 'Reads the files of the project folders you open, and knows when they change.' },
        { cap: 'Write', reason: 'Saves your project\'s files in its folder, and the .zip archives you export.' },
        { cap: 'Clipboard', reason: 'Copy problems: puts your project\'s problems and console on the clipboard.' },
        // 0.6.0: the Terminal part's consoles are GEM Cutter's
        { cap: 'Terminal', reason: 'Runs the consoles you open in its Terminal part, as you.' },
    ],
}
