// widgets/picture-editor/entry.ts
//
// GEM PICTURE EDITOR 0.1.0 (2026-11-05; PhotinoVue1 claude/paste-image-design.md round 3): GEM Layer's picture
// editor. role 'picture-editor': it runs in a window of its own, opened by "Edit picture" (the file menu), with ONE
// picture handed to it (that file only, while GEM Layer runs). Crop, pen, highlighter, arrow, rectangle, ellipse,
// text, eraser (the ink kit); Copy to the clipboard, Save (over the original or a copy), Discard. Unsaved changes come
// back after a restart (sdk.window().keep).
// 0.3.0 (GEM Layer P4b): Read text: zones over the text, read with GEM Layer's text recognition (sdk.text()), an
// editable panel, Copy text, Copy picture and text, Save text….
// 0.5.0 (2026-12-07; GEM Layer claude/shell-changes-2026-12-07-picture-editor-grid.md): in a hub's grid too (GEM Layer
// offers a picture editor declaring contexts.grid there, never the sidebar or the toolbar): Open a picture…, a picture
// dropped on it, Edit picture ▸ On the <hub> (sdk.onHandOff); its picture and unsaved edits kept for Reopen.
import Widget from './Widget.vue'
import { COMMANDS, GESTURES } from './commands'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Layer's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'gem-easel',
    version: '0.8.0',   // 0.8.0 (2026-12-30, GEM Layer's V3): in GEM Layer's language (English, French): its bar, menus, messages, the Text panel, its keys and gestures, its permissions' reasons (sdk.i18n(); its French in locales/fr.json). Its name stays GEM Easel. 0.7.0 (2026-12-17): GEM Layer's colour picker for another colour (was the browser's); narrow, the colour button opens it with the seven colours first. 0.6.1 (2026-12-15): with no picture (in a hub or a window, as the GEM Dock opens it), "Open a picture, or start a new one": New picture and Open a picture… (no blank picture by itself); Open… and ⋯ ▸ New picture in a window too; Discard in a hub goes back to that screen. 0.6.0 (2026-12-15): never empty in a hub: with no picture it shows a blank one (white, 1280 × 720) to draw on; Save as… the first time, then it's that file; a drawing on it comes back after a restart; ⋯ ▸ New blank picture; Discard goes back to a blank picture; Reopen <name> in the bar while the blank one shows. 0.5.1 (2026-12-13): its icon in colour where GEM Layer shows app icons (the GEM Dock: GEM Layer's icon colours, data-gem-tile / -main / -accent on icon.svg); the theme's two tones everywhere else. 0.5.0 (2026-12-07, Guillaume): a grid version: placed in a hub, it opens its own pictures (Open a picture…, a picture file dropped on it, or Edit picture ▸ On the <hub>), remembers the picture and the changes not saved (Reopen after a restart), asks Save / Discard before another picture, saves with Ctrl+S, and folds its bar under 640 px (one button each for the tool, the colour and the size; Copy, Open and Discard under ⋯). 0.4.1 (2026-12-04): declares its window (contexts.window: the Skins page previews it in one); as a preview with no picture, an empty editor (the checkerboard, no message). 0.4.0 (2026-12-04): its look is a GEM Layer skin (the bars and the Text panel, the tool palette, the swatches, the area around the picture, the picture's shadow); its text buttons, the language list and the text area are GEM Layer's controls (Save and Read text its primary buttons); its colours follow the theme (the white hover was a dark theme's). 0.3.3 (2026-12-03): measures itself with GEM Layer's observeSize (with its box, at the pace the page can take while it resizes; was its own ResizeObservers). 0.3.2 (2026-11-14): GEM Layer's colours. 0.3.1 (2026-11-14): sizes follow Appearance (built with the Text size / Roundness step)
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    displayName: 'GEM Easel',
    description: 'Crops and draws on pictures and screenshots: pen, highlighter, arrows, shapes, text. Reads the text in them. Copy the result to the clipboard or save it.',
    category: 'media',
    icon,   // CHANGED (2026-12-11): a picture the widget ships (was 'image')

    // GEM Layer's picture editor: a window of its own per picture ("Edit picture"), and (0.5.0) a hub's grid
    role: 'picture-editor',
    // 0.4.1 (2026-12-04): a window of its own (GEM Layer's Skins page previews it there). 0.5.0: a hub's grid too
    contexts: {
        window: {},
        grid: { minSize: { width: 320, height: 240 }, defaultSize: { width: '50%', height: '70%' } },
    },

    // 0.5.0: a picture file dropped on it opens there (the host keeps the pictures of a drop)
    drop: {
        zones: {
            picture: {
                label: 'Open the picture',
                payloads: ['gex/file-refs', 'gex/file-selection'],
                accepts: { kinds: ['file'], extensions: ['.png', '.jpg', '.jpeg', '.webp', '.bmp'], maxCount: 20 },
                autoFilter: true,
                effect: 'copy',
            },
        },
    },

    commands: COMMANDS,
    gestures: GESTURES,

    defaults: { data: {}, view: {} },

    capabilities: [
        { cap: 'Read', reason: 'Opens the picture you hand it with Edit picture, open with Open a picture… or drop on it.' },
        { cap: 'Write', reason: 'Saves the picture (over the original, or as a copy where you choose) and the text read in it.' },
        { cap: 'Clipboard', reason: 'Copies the edited picture, or the text read in it, to the clipboard when you ask.' },
    ],
}
