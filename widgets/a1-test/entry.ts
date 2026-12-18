// widgets/a1-test/entry.ts
//
// A1 TEST WIDGET (2026-12-18): a widget to install from a file (Add widget ▸ Install from file), to try what GEM Shell
// does with a new version's permissions (GEM Shell's claude/widget-update-design.md). Not GEM Shell's: never installed
// into its runtime-widgets (build it with --no-install), left out of --all (widgets.skip.json, fixtures).
//
//   npm run build -- a1-test --no-install   ->   dist/runtime-widgets/a1-test/index.js
//
// To make a new version: change BUILD in Widget.vue (the bundle's hash changes), build again.
import Widget from './Widget.vue'

export default {
  api: '1.0',
  id: 'a1-test',
  version: '1.0.0',
  displayName: 'A1 Test',
  Component: Widget,

  contexts: {
    grid: {
      minSize: { width: 260, height: 160 },
      defaultSize: { width: 360, height: 220 }
    },
    sidebar: { minHeight: 140 }
  },

  capabilities: [
    { cap: 'Write', reason: 'Writes the test file you name' }
  ]
}
