// src/widgets/items/entry.ts

import Widget from './Widget.vue'
import { ICON_SIZE_IDS, ICON_SIZE_ICON_LABELS, ICON_SIZE_LABELS } from './iconSizes'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Layer's two-tone set: claude/widget-icons-design.md)

/** Icons / Media: how the cells flow (view.arrange; the Layout menu, after the sizes). */
const ARRANGES = [
    { id: 'rows', label: 'Arrange in rows' },
    { id: 'columns', label: 'Arrange in columns' },
]

// Menu: contributed by the host (contextmenu/actions/core.ts registerItemsContributions), Refresh
// included (2026-10-24: a widget's own contributions may only run its own actions).

// ============================================================================
// Widget definition
// ============================================================================

export default {
    api:     '1.0',
    id:      'gem-files',
    displayName: 'GEM Files',
    icon,   // NEW (2026-12-11): a picture the widget ships
    version: '0.28.2',   // 0.28.2 (2026-12-30): its permissions' reasons in GEM Layer's language too (locales/fr.json). 0.28.1 (2026-12-30): Properties and its Permissions tab in GEM Layer's language too (their numbers, sizes and dates in its locale; Ko, Mo… in French; a drive's partition, a row's "Denied: …", the fragment count as whole sentences). 0.28.0 (2026-12-29, GEM Layer's V3): in GEM Layer's language (English, French): its words through sdk.i18n() (words.ts; its French in locales/fr.json; quickFilter.ts's menus through setFilterWords), its counts and numbers in that language, its sentences whole ("Small icons", a type list's "A, B or C", a person's kind); Properties and its Permissions tab come next. Its name stays GEM Files. 0.27.1 (2026-12-27, GEM Layer's windows per screen): a drag from the pane works in any of GEM Layer's windows (its press, its moves and its points read in the pane's own window, not the main one's). 0.27.0 (2026-12-22, GEM Layer 2026-12-22): the Type filter's types are GEM Layer's (sdk.fileTypes(): the same as the menus' "Applies to" and every widget); Edit types… opens GEM Layer's File types; the types made here before move there once (an older GEM Layer: this widget's own, as before). 0.26.0 (2026-12-21): a slow second click on the one selected item renames it, as in Windows (no drag, no double click). 0.25.3 (2026-12-19): startsAt kind 'folder' (its start place is a folder only: web addresses are GEM Web's, placed on its own). 0.25.2 (2026-12-19): startsAt: a hub asks for its start folder when it's placed (⋮ ▸ Start place… later). 0.25.1 (2026-12-19): blursWallpaper: its focus blurs the hub's wallpaper when the theme's blur is "Only while a widget that asks for it has focus". 0.25.0 (2026-12-14): type to select, as in Windows: letters typed quickly jump to the first name starting with them (the whole folder: GEM Layer's ListingSource.findPrefix), the same letter again to the next one; forgotten after a second's pause. An older GEM Layer: nothing. 0.24.3 (2026-12-14): internet shortcuts (.url) show their own icon (a Steam game's: GEM Layer reads its IconFile). 0.24.2 (2026-12-14): Copy here (a right-drag dropped in the items' own folder) makes their copies there, named by the collision pattern (it did nothing); a folder dropped onto itself or into itself does nothing, without a word; a folder being dragged isn't lit as a place to drop. 0.24.1 (2026-12-13): its icon in colour where GEM Layer shows app icons (the GEM Dock: GEM Layer's icon colours, data-gem-tile / -main / -accent on icon.svg); the theme's two tones everywhere else. 0.24.0 (2026-12-13): a subtle border down each side (a colour of its own: Side borders); the list's arrow edges from GEM Layer (a thin bar at each end, an arrow when more is that way). 0.23.0 (2026-12-13): GEM Layer's scroll handle instead of the scrollbars (<gem-scroll-handle>: shown while the list scrolls and when pointing at its edge, dragged, a press beside it moves a page), along the bottom when arranged in columns; the Details layout's rows too. 0.22.0 (2026-12-13): files that arrive and renames are exact, another app's too: GEM Layer's listing says what a refresh changed (snapshot.changes), and the rows glow as they come on screen within 4 s (also those scrolled to). An older GEM Layer: the 0.20.0 guess. 0.21.0 (2026-12-13): wears GEM Navigator's shared look (shared/navigator-ui, @look): one skin family with GEM Web (gem-navigator: a skin made for one shows for the other), the colours text / muted / accent / halo / danger from there, and its notices are navigator-ui's NavNotice (GEM Web's "Couldn't open this page" looks the same). 0.20.2 (2026-12-13): the names' halo is a real soft shadow (a 1 px drop and a wider glow, stacked) in GEM Layer's --gem-text-halo (black or white against the theme's text; the theme's bg was a green from the wallpaper), readable over a busy picture. 0.20.1 (2026-12-13): no light tile behind the icons (the cells lost their transparent fill in 0.19.0); dragging over the pane no longer rings every row (the pane's state is receiving, not drop); the names' halo tighter and checked against the names. 0.20.0 (2026-12-13): motion, in the skin: a selection draws in, files that arrive (a paste, a new folder, a download) glow, a renamed name glows, cut fades in and out, the folder a drop goes into pulses, thumbnails lift under the pointer, filter chips pop in. The moments (picked, fresh, renamed) are raised through GEM Layer's ui.moment when they happen, never on scroll (the rows are virtual). 0.19.1 (2026-12-13): the Properties window, the Permissions tab, the people picker and the File types panel wear the skin too: the theme's colours (were fixed for a dark one: the reds, greens, the tags' blue), GEM Layer's buttons, fields, checkboxes, selects and tabs, and their own slots (headings, the name field, the picker and its rows, the × buttons, the types' cards, tags, fields and suggestions). 0.19.0 (2026-12-13): its look is its default skin (Widget.vue's <style skin>: rows, cells, names, the Details header, badges, the marquee, the chips, the pager; the theme's colours in every theme). New: the names' halo (readable over a folder's picture), a hover on rows, and a notice in the pane's middle for an empty folder, nothing matching the filter (Clear filter), a folder that can't be read (Ask again / Try again) and a slow first read (after 300 ms). Rows are a listbox (selected: aria-selected). 0.18.0 (2026-12-12, GEM Layer's drops from outside): a web link dropped on the list (from a page, GEM Web's address bar, a browser, a web favorite) makes a .url shortcut to it in the folder under the cursor (or this one), named after its page; a picture dragged from a web page is saved there as a file (its own name; a taken name gets the naming pattern). 0.17.1 (2026-12-03): measures itself with GEM Layer's observeSize (the sidebar's drag lagged with Items in the grid). 0.17.0 (2026-11-21, #16): filters stack: several types at once (OR: Pictures or Videos) with Show (AND); "Files only" is called Hide folders; one chip per part (Show, Type), each with its ▾ menu and ✕; the chips' menus and the Filter command (Ctrl+Shift+F) are GEM Layer's menu (ui.openMenu: check boxes that stay open, Sort ▸ / Show ▸ / Type ▸), the right-click Filter submenu still the arranged one (a type there toggles). A saved one-type filter still reads. 0.16.9 (2026-11-16): the Properties window's tabs are GEM Layer's tab strip (← / →). 0.16.8 (2026-11-14): the Properties window sized for the text. 0.16.7 (2026-11-14): GEM Layer's colours; icon cells wider at large text; rows remeasured on a text size change. 0.16.6 (2026-11-14): the details header grows with the text. 0.16.5 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step). 0.16.4 (2026-11-13): the arrow on files and folders (GEM Layer's --gem-cursor-item), no grab hands
                         // 0.16.3 (2026-11-13): fragmentation in colours: green under 10 %, amber to 30 %, red beyond
                         // 0.16.2 (2026-11-13, GEM Layer D4): a drive's fragmentation / last optimization, as Windows'
                         // optimizer last measured it (General), its last full run (Hardware)
                         // 0.16.1 (2026-11-13): the folder shown can be renamed from its Properties (the pane follows it);
                         // the space pie no longer clipped
                         // 0.16.0 (2026-11-13, GEM Layer drive properties): Properties renames (the Name field, saved
                         // with the footer); a drive's own General (space as a pie, Windows' tools) and Hardware tab
                         // 0.15.1 (2026-11-12): the selected count is anchored on its pane (GEM Layer hides it behind
                         // the file dialog and other questions; the dialog's own shows)
                         // 0.15.0 (2026-11-12): one selection across panes (globalSelection.ts): selecting in a pane
                         // clears the others' (focusing or scrolling clears nothing; the file dialog's apart); the
                         // count shows at the top right of the main view (GEM Layer's status tip)
                         // 0.14.0 (2026-11-05, GEM Layer H4c-6): one line per person, every line editable (GEM Layer writes
                         // the rows: lowered here, No access); "Add or edit" focuses someone already listed
                         // 0.13.2 (2026-11-05, GEM Layer H4c-5): "No access" means no access on Windows too (written as a row
                         // denying everything, said once); partly denied rows under Advanced
                         // 0.13.1 (2026-11-05, GEM Layer H4c-4): Permissions without scrollbars (People / Advanced views, the
                         // picker in the tab's place, short lists scroll), GEM Layer's risk question when a choice is
                         // made (Keep undoes that choice only), a refused owner shown with Undo, "needs admin" owners
                         // 0.13.0 (2026-11-05, GEM Layer H4c): the Permissions tab edits (PermissionsTab.vue: owner, who may
                         // use it in five words, denied rows, inheritance; Linux's mode, UNTESTED), the Permissions capability
                         // 0.12.1 (2026-11-05, GEM Layer H4b P4): Properties in tabs, attributes saved with GEM Layer's footer
                         // (Discard / Save), Alt+Enter through ui.showProperties
                         // 0.12.0 (2026-11-05, GEM Layer H4b): the Properties window (PropertiesWindow.vue, sdk.ui().openWindow),
                         // GEM Layer's Properties entries handed here (ui.onPropertiesRequest), Alt+Enter
                         // 0.11.2 (2026-11-05): a middle-click on a folder opens it in a new tab (GEM Layer's "Open where?")
                         // 0.10.0 (GEM Layer 2026-10-30, M2): useVirtualFlow + a ListFlow; 0.10.1 (M3): Arrange in columns;
                         // 0.11.0 (D4b, 2026-10-31): hidden / protected files from sdk.prefs(); the Layout of a new folder setting
                         // 0.11.1 (2026-10-31): Filter ▸ Sort in the file dialog (Show / Type greyed there)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    // A file explorer (GEM Layer 2026-10-31, E4a): works in panes; one explorer is GEM Layer's default
    role: 'explorer',
    // NEW (0.25.1, GEM Layer 2026-12-19): a file list reads better on a calm background: its focus blurs the hub's
    // wallpaper (when the theme's blur waits for a widget that asks for it)
    blursWallpaper: true,
    // NEW (0.25.2, GEM Layer 2026-12-19, A5): a start place in a hub (its rpath, which it already opens): asked when it's
    // placed, ⋮ ▸ Start place… in Edit Layout, opened at each start of GEM Layer. Its pane can also start on a web page.
    startsAt: { label: 'Start folder', kind: 'folder' },
    // Takes files and folders anywhere in the pane (dropped on a folder row: into
    // that folder). Moves them (Shift / Ctrl choice: backlog). See the host's
    // widgets/dnd/dropSpec.ts for every field and its default.
    // 0.18.0: web links too (a .url shortcut to it; a picture dragged from a page: saved as a file, useItemsDragDrop.ts)
    drop: {
        payloads: ['gex/file-refs', 'gex/file-selection', 'gex/url'],
        effect: 'move',
        effects: { 'gex/url': 'link', 'gex/url:file': 'copy' },
    },

    // ── Commands (the key mapper, 2026-10-24) ────────────────────────────────
    // Run while this list has your focus (you clicked in it, or Tabbed into it): Widget.vue's
    // onCommand gets the id. The keys are defaults: the user changes them in Keyboard shortcuts.
    commands: [
        { id: 'rename', name: 'Rename', keys: ['F2'],
          description: 'Renames the selected file or folder in place: its name becomes editable in the list. Enter keeps the new name, Escape cancels.' },
        { id: 'delete', name: 'Delete', keys: ['Delete'],
          description: 'Moves the selected files and folders to the Recycle Bin (they can be restored from there).' },
        { id: 'delete-permanent', name: 'Delete permanently', keys: ['Shift+Delete'],
          description: 'Deletes the selected files and folders for good, without the Recycle Bin. Always asks first.' },
        // 0.8.6: copy / cut / paste (were only in the menu); cut items look faded until the clipboard changes.
        { id: 'copy', name: 'Copy', keys: ['Ctrl+C'],
          description: 'Copies the selected files and folders to the clipboard, to paste them elsewhere (here, another folder, or another app).' },
        { id: 'cut', name: 'Cut', keys: ['Ctrl+X'],
          description: 'Cuts the selected files and folders: pasting them elsewhere moves them there. They look faded until then.' },
        { id: 'paste', name: 'Paste', keys: ['Ctrl+V'],
          description: 'Pastes what the clipboard holds into the folder shown: a copy, or a move after a cut.' },
        // 0.8.7
        { id: 'new-folder', name: 'New folder', keys: ['Ctrl+Shift+N'],
          description: 'Creates a folder in the folder shown ("New folder", or the next free name) and opens its name for typing: Enter keeps it.' },
        { id: 'select-all', name: 'Select all', keys: ['Ctrl+A'],
          description: 'Selects every file and folder in the folder shown (all pages, when the list is paged).' },
        { id: 'refresh', name: 'Refresh', keys: ['F5'],
          description: 'Lists the folder again, for changes the list didn\'t show yet. A folder you were refused asks for access again.' },
        { id: 'page-next', name: 'Next page', keys: ['Alt+PageDown'],
          description: 'In a paged list (Layout ▸ Paged): shows the next page.' },
        { id: 'page-prev', name: 'Previous page', keys: ['Alt+PageUp'],
          description: 'In a paged list (Layout ▸ Paged): shows the previous page.' },
        { id: 'page-goto', name: 'Go to page', keys: ['Ctrl+G'],
          description: 'In a paged list (Layout ▸ Paged): opens the pager\'s page number box, to type the page to show.' },
        { id: 'filter', name: 'Filter', keys: ['Ctrl+Shift+F'],
          description: 'Opens the Filter menu: the sort order, folders only or files only, one type of file (Pictures, Videos, your own types…), or clears the filter. Kept per folder.' },
        // 0.12.0
        { id: 'properties', name: 'Properties', keys: ['Alt+Enter'],
          description: 'Shows the properties of the selected files and folders (of the folder shown when nothing is selected) in a window: size, dates, attributes, media details, permissions and checksums. Fold it into the operations tray to keep it for later.' },
    ],

    // ── Context declarations ────────────────────────────────────────────────
    // Static metadata consumed by:
    //   - ContextMenuEditor (left-panel tabs)
    //   - Command template picker (context filter)
    //   - Config storage key mapping
    //
    // builtin: true  → resolved by contextResolver's built-in logic
    // builtin: false → widget component registers a detector via
    //                  registerContextDetector() in onMounted
    menuContexts: [
        { id: 'background', label: 'Empty area',       icon: '🖥',  builtin: true },
        { id: 'file',       label: 'File',              icon: '📄',  builtin: true },
        { id: 'folder',     label: 'Folder',            icon: '📁',  builtin: true },
        { id: 'multi',      label: 'Multiple selected', icon: '⬛',  builtin: true },
    ],
	
    // ── The widget's own menu items (2026-10-27) ─────────────────────────────
    // Right-click on empty space: Filter ▸ (Sort ▸, Show ▸, Type ▸, Clear filter).
    // CHANGED (0.9.0, GEM Layer 2026-10-29: declared submenus): its entries are declared here, so the user can
    // reorder and hide them in Settings › Context Menu; the lists only known when the menu opens are slots, and
    // the ticks and current values come with each right-click (Widget.vue openContextMenu: slots, state;
    // quickFilter.ts filterMenuParts). A choice reaches onMenuItem.
    menus: { items: [
        // 0.11.1: shown in a file dialog too, for its Sort; Show and Type are greyed there (the dialog's own type
        // filter applies), Clear filter left out. Rules the user can change in Settings › Context Menu.
        { id: 'filter', type: 'submenu', label: 'Filter', icon: '⏷', contexts: ['background'],
          children: [
            { id: 'sort', type: 'submenu', label: 'Sort', children: [
                { slot: 'sort.columns', label: 'Sort columns' },
            ] },
            { id: 'show', type: 'submenu', label: 'Show', disableWhen: ['dialog'], children: [
                { id: 'show.all', label: 'Everything' },
                { id: 'show.folders', label: 'Folders only' },
                { id: 'show.files', label: 'Hide folders' },   // 0.17.0: was "Files only" (the same: no folders)
            ] },
            // 0.17.0: a type chosen here joins the others (OR) or comes off; Any type clears them
            { id: 'type', type: 'submenu', label: 'Type', disableWhen: ['dialog'], children: [
                { id: 'type.any', label: 'Any type' },
                { slot: 'type.list', label: 'Your types and the built-in ones' },
                { slot: 'type.focused', label: "The selected file's type" },
                { type: 'separator' },
                { id: 'types.edit', label: 'Edit types…', title: 'Make your own types, delete them, or hide built-in ones' },
            ] },
            { type: 'separator' },
            { id: 'clear', label: 'Clear filter', hideWhen: ['unfiltered', 'dialog'] },
          ] },
    ] },
    // 0.9.0: menu situations ("Disable when…" in Settings › Context Menu)
    menuStates: [
        { id: 'unfiltered', label: 'Nothing is filtered' },
        { id: 'dialog', label: 'In a file dialog' },
    ],

	actions: [
		{
			id: 'navigate',
			label: 'Navigate to folder',
			accepts: {
				extensions: [],        // folders don't have extensions
				contexts: ['folder'],  // only offered when right-clicking a folder
			},
			contextMenu: {
				label: 'Open in this pane',
				icon: '📂',
				submenuLabel: 'File Pane',
			},
		},
		{
			id: 'reveal',
			label: 'Reveal file',
			accepts: {
				contexts: ['file'],
			},
			contextMenu: {
				label: 'Reveal in this pane',
				icon: '🔍',
				submenuLabel: 'File Pane',
			},
		},
	],

    contexts: {
        grid: {
            layouts: [
                { id: 'list',    icon: '☰', tooltip: 'List'    },
                // Icons (0.7.0, was Grid; the id stays so saved views keep it): its columns follow the pane, and
                // the Layout menu's Icons entry opens its sizes (view.itemSize; Ctrl + wheel steps them too).
                // 0.10.1: and how they flow (view.arrange, after the sizes): rows, or columns scrolling sideways.
                { id: 'grid',    icon: '▦', tooltip: 'Icons',  columns: false,
                  sizes: ICON_SIZE_IDS.map(id => ({ id, label: ICON_SIZE_ICON_LABELS[id] })), arranges: ARRANGES },
                // Media (0.8.0): thumbnails of pictures, videos, music covers and PDFs (Media capability);
                // the same automatic columns and sizes as Icons, bigger.
                { id: 'media',   icon: '🖼', tooltip: 'Media',  columns: false,
                  sizes: ICON_SIZE_IDS.map(id => ({ id, label: ICON_SIZE_LABELS[id] })), arranges: ARRANGES },
                { id: 'details', icon: '▤', tooltip: 'Details' },
            ],
            // Layout menu gets "Single page" / "Paged ▸"; the choice is stored per folder
            paging: { pageSizes: [100, 250, 500, 1000, 2500, 5000], defaultPageSize: 500 },
            minSize: { cols: 2, rows: 2 },
        },
        // 0.9.2 (GEM Layer 2026-10-29, Session K): no sidebar (nor toolbar) context. The explorer works in panes
        // only (folder tabs, hubs' grids, the file dialog): its navigation and its focus are a pane's. The shell
        // enforces it for whichever widget is the explorer.
    },

    // ── Settings (its page in GEM Layer's Settings; sdk.settings(), 0.11.0) ───────────────────────────
    // Hidden and protected files aren't here: they are GEM Layer's (Settings ▸ Files & drives), for every
    // widget alike, read through sdk.prefs().
    settings: {
        fields: [
            {
                key: 'newFolderLayout', type: 'choice', label: 'Layout of a new folder', default: 'auto',
                // CHANGED (0.28.0): one literal (its key in locales/fr.json: npm run i18n reads literals)
                hint: 'How a folder you never changed the layout of opens. Automatic: Media for a folder of pictures, videos or music, Details otherwise. A folder keeps its own layout once you change it there.',
                choices: [
                    { value: 'auto', label: 'Automatic' },
                    { value: 'details', label: 'Details' },
                    { value: 'list', label: 'List' },
                    { value: 'grid', label: 'Icons' },
                    { value: 'media', label: 'Media' },
                ],
            },
        ],
        groups: [{ title: 'Folders', keys: ['newFolderLayout'] }],
    },

    defaults: {
        data: { rpath: '' },
        // A folder with no view of its own (folder tabs and hubs alike) starts from view + folderView (GEM Layer,
        // 2026-10-27); then the user's "Layout of a new folder" (settings above, Widget.vue): Automatic keeps
        // this, or Media for a folder of pictures / videos / music.
        folderView: { layout: 'details' },
        view: {
            layout:       'list',
            columns:      1,
            itemSize:     'md',
            showHidden:   false,
            navigateMode: 'internal',
        },
    },

    capabilities: [
		{ cap: 'Read',      reason: 'Lists directory contents and validates paths' },
		{ cap: 'Write',     reason: 'Moves, copies, renames, and deletes files' },
		{ cap: 'Metadata',  reason: 'Resolves file icons and shortcut targets' },
		{ cap: 'Clipboard', reason: 'Copies and cuts files to the clipboard' },
		{ cap: 'Media',     reason: 'Shows thumbnails of pictures, videos and music covers in the Media layout' },
		{ cap: 'Permissions', reason: 'Changes who may use a file or folder, from its Properties window (asked per item)' },
	]
}
