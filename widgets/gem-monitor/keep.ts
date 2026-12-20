// widgets/gem-monitor/keep.ts
//
// NEW (1.6.0, 2026-12-20; GEM Shell's claude/monitor-temps-design.md): what this copy shows, kept across a tab switch
// (Guillaume: "so it feels like it's not unmounted"): a lifecycle cell (sdk.lifecycle().cell, plain data, kept until
// the copy is removed, through hibernation too). Without the lifecycle API, a plain ref (as before).
import { ref, type Ref } from 'vue'
import type { WidgetSdk } from 'gexplorer/widgets'

export function keep<T>(sdk: WidgetSdk | undefined, key: string, initial: T): Ref<T> {
    const life = sdk?.lifecycle?.()
    return life ? life.cell<T>(`gm-view:${key}`, initial) : (ref(initial) as Ref<T>)
}
