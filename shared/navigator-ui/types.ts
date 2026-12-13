// shared/navigator-ui/types.ts (1.0.0, 2026-12-13)

/**
 * The message in a pane's middle (NavNotice). `kind` is its state in the skin: GEM Files' empty, no-match, error,
 * loading; GEM Web's error. `detail` is a line under the hint (an address).
 */
export type NavNoticeData = {
    kind: 'empty' | 'no-match' | 'error' | 'loading'
    icon?: string
    title: string
    hint?: string
    detail?: string
    action?: { label: string; run: () => void }
}
