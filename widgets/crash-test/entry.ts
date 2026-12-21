// widgets/crash-test/entry.ts
//
// CRASH TEST WIDGET (2026-12-21; GEM Shell's V1 crash reports, claude/design-2026-12-21-crash-reports.md): errors on
// purpose, to see them land in GEM Shell's run log ([widget crash-test] lines in <profile>\logs) and in a report
// (Settings ▸ Problem reports ▸ Report a problem). A widget can't end GEM Shell itself: the crash tests that do are in
// that same Settings page (debug builds).
// Not GEM Shell's: never installed into its runtime-widgets (build it with --no-install), left out of --all
// (widgets.skip.json, fixtures). Install it from the file (Add widget ▸ Install a widget from a file…).
//
//   npm run build -- crash-test --no-install   ->   dist/runtime-widgets/crash-test/index.js
import Widget from './Widget.vue'

export default {
  api: '1.0',
  id: 'crash-test',
  version: '1.0.0',   // 1.0.0 (2026-12-21): the first: throw in a click, a promise, a timer, the render; console lines; a flood
  displayName: 'Crash Test',
  Component: Widget,

  contexts: {
    grid: {
      minSize: { width: 280, height: 220 },
      defaultSize: { width: 380, height: 320 }
    },
    sidebar: { minHeight: 220 }
  },

  capabilities: []
}
