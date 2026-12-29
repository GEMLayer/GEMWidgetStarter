// widgets/viewport-test/entry.ts
// A throwaway test widget (2026-12-28, GEM Layer V5): sdk.ui().viewport(), useViewport(), matchMedia() on several
// screens. Not for release: remove it with `npm run remove -- viewport-test --yes` once tried.
import Widget from './Widget.vue'

export default {
  api: '1.0',
  id: 'viewport-test',
  displayName: 'Viewport Test',
  version: '0.1.0',
  license: 'PolyForm-Noncommercial-1.0.0',
  Component: Widget,
  contexts: {
    grid: { minSize: { width: 220, height: 160 }, defaultSize: { width: 320, height: 220 } },
    // popOut (⧉): this copy in a window, to push to the other screen
    window: { layouts: [{ id: 'main', icon: '▦', tooltip: 'Viewport' }] },
  },
}
