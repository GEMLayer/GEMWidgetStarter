// widgets/web/entry.ts
//
// GEM WEB (2026-12-08, GEM Shell's GEM Navigator; claude/web-browsing-design.md, claude/web-navigator-batch1-design.md):
// GEM Shell's web browser: the browser half of GEM Navigator (the explorer's pair), showing a pane's web addresses.
// Placed in a hub on its own (0.2.4) it's a GEM Navigator pane starting on a page: its folders show in GEM Shell's
// explorer, the same pane. GEM Shell's path bar, tabs, Back / Forward / Up and site button are around it.
import Widget from './Widget.vue'
import icon from './icon.svg?inline'   // NEW (2026-12-11): its icon (GEM Shell's two-tone set: claude/widget-icons-design.md)

export default {
    api: '1.0',
    id: 'gem-web',
    displayName: 'GEM Web',
    icon,   // NEW (2026-12-11): a picture the widget ships
    version: '0.2.4',   // 0.2.4 (2026-12-19): placed in a hub on its own (startsAt kind 'page': GEM Shell asks for its start page, your search engine's by default); a folder there shows in GEM Shell's explorer, the same pane. 0.2.3 (2026-12-19): blursWallpaper: its focus blurs the hub's wallpaper when the theme's blur is "Only while a widget that asks for it has focus". 0.2.2 (2026-12-13): its icon in colour where GEM Shell shows app icons (the GEM Dock: GEM Shell's icon colours, data-gem-tile / -main / -accent on icon.svg); the theme's two tones everywhere else. 0.2.1 (2026-12-13): in a preview (the Skins page's stage, Appearance, Add widget) a sketch of a page and its loading line breathing on a loop: previews load no page (no network there, and a page can't be scaled into a stage). 0.2.0 (2026-12-13): its look is a skin: GEM Navigator's shared look (shared/navigator-ui: one skin family with GEM Files, the same colours, "Couldn't open this page" as GEM Files' messages, Retry as GEM Shell's button) and its own loading line (a skin slot: it breathes in the accent while loading, where 0.1 swept a band). 0.1.0 (2026-12-08): the first: a browsing surface filling the pane, following the page's
                        // history (GEM Shell's Back / Forward step the page's own), a loading line, "couldn't open" with Retry
    license: 'PolyForm-Noncommercial-1.0.0',
    Component: Widget,
    // A web browser: GEM Navigator's browser half (one browser is GEM Shell's: Settings ▸ Web); in a hub's grid on its own
    role: 'browser',
    // NEW (0.2.4, GEM Shell 2026-12-19): placed in a hub, GEM Shell asks for its start page (empty: your search engine's)
    startsAt: { label: 'Start page', kind: 'page' },
    // NEW (0.2.3, GEM Shell 2026-12-19): a page reads better on a calm background: its focus blurs the hub's wallpaper
    // (when the theme's blur waits for a widget that asks for it)
    blursWallpaper: true,
    about: `# GEM Web

GEM Shell's web browser. It shows the web pages you open in GEM Navigator: type an address (or what to search for) in
the path bar, follow a link, open a web favorite. Back, Forward and Up work as they do for folders; the button before the
address says whether the connection is private and signs you out of a site.

Your sign-ins in GEM Web are its own: GEM Shell's widgets don't share them.`,

    contexts: {
        grid: {
            minSize: { cols: 2, rows: 2 },
            maxSize: { cols: 24, rows: 24 },
            defaultSize: { cols: 8, rows: 6 },
        },
    },

    defaults: { data: {}, view: {} },
}
