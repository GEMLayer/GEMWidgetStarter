// widgets/gem-monitor/sample.ts
//
// NEW (1.7.1, 2026-12-21; GEM Shell B13: previews are samples): SAMPLE READINGS for a preview (Add widget,
// Appearance, the Skins page). A preview never reads the computer: sdk.monitor() is refused there, and asking the
// Performance permission is a cost a preview never has. This stands in for it (the same WidgetMonitor), so every view
// shows what it would: gentle waves around plausible values, a few programs, a GPU with its sensors.
import type { WidgetMonitor, MonitorWatch, MonitorWatchOptions, MonitorSample, MonitorSet, MonitorInfo, MonitorProcess, MonitorTree } from 'gexplorer/widgets'

const GB = 1024 ** 3
const MB = 1024 ** 2
const CORES = 8

const INFO: MonitorInfo = {
    os: 'Sample computer',
    cpuName: 'Sample CPU, 8 cores',
    logicalCores: CORES,
    totalMemory: 32 * GB,
    disks: ['C:'],
    adapters: [{ id: 'sample-eth', name: 'Ethernet', kind: 'ethernet', linkBits: 1_000_000_000 }],
    gpus: ['Sample GPU'],
}

/** A value waving gently between <lo> and <hi> (seconds <t>, its own <phase>). */
const wave = (t: number, lo: number, hi: number, period: number, phase = 0) =>
    lo + (hi - lo) * (0.5 + 0.5 * Math.sin((t / period + phase) * 2 * Math.PI))

function proc(pid: number, name: string, t: number, cpu: [number, number], mem: number, gpu = 0): MonitorProcess {
    return {
        pid, ppid: 4, name, cpu: wave(t, cpu[0], cpu[1], 11, pid / 97), priv: mem * MB, ws: mem * 0.8 * MB,
        read: wave(t, 0, 2 * MB, 7, pid / 13), write: wave(t, 0, MB, 9, pid / 17), threads: 20 + (pid % 40), handles: 400 + (pid % 900),
        gpu, gpuMem: gpu ? 600 * MB : 0, gpuSpill: 0, gpuPaged: null, runtimes: gpu ? ['D3D12'] : null,
    }
}
const tree = (p: MonitorProcess): MonitorTree => {
    const { ppid: _ppid, ...rest } = p
    return { ...rest, count: 1, parts: [p] }
}

function sampleAt(sets: readonly MonitorSet[], pid: number | null): MonitorSample {
    const t = Date.now() / 1000
    const has = (s: MonitorSet) => sets.includes(s)
    const s: MonitorSample = { at: Date.now() }
    const total = wave(t, 18, 42, 20)
    if (has('cpu')) s.cpu = { total, kernel: total / 4, cores: Array.from({ length: CORES }, (_, i) => Math.min(100, wave(t, 5, 70, 8 + i, i / CORES))) }
    if (has('memory')) s.memory = {
        total: 32 * GB, available: wave(t, 17, 19, 60) * GB, committed: 16 * GB, commitLimit: 40 * GB, cached: 6 * GB,
        pagedPool: 600 * MB, nonPagedPool: 400 * MB, processes: 214, threads: 3120, handles: 98_000,
    }
    if (has('disks')) s.disks = [{ name: 'C:', read: wave(t, 0, 40 * MB, 13), write: wave(t, 0, 12 * MB, 17, 0.3), active: wave(t, 1, 25, 13), queue: 0 }]
    if (has('network')) s.network = [{ id: 'sample-eth', name: 'Ethernet', received: wave(t, 20_000, 3 * MB, 15), sent: wave(t, 5_000, 400_000, 19, 0.5), linkBits: 1_000_000_000 }]
    if (has('gpu')) s.gpu = [{
        name: 'Sample GPU', total: wave(t, 8, 35, 16, 0.2), engines: { '3D': wave(t, 8, 35, 16, 0.2), Copy: 2 }, dedicated: 2.5 * GB, shared: 300 * MB,
        sensors: { tempC: Math.round(wave(t, 48, 56, 40)), powerW: Math.round(wave(t, 40, 90, 16, 0.2)), powerLimitW: 220, clockMHz: 1800, memClockMHz: 9500, fanPct: 34, memBusy: 12 },
    }]
    if (has('temps')) s.temps = [{ id: 'sample-cpu', name: 'CPU', kind: 'cpu', celsius: Math.round(wave(t, 52, 61, 30)) }]
    const list = [
        proc(5120, 'browser.exe', t, [3, 12], 1900, 6),
        proc(6204, 'GEMShell.exe', t, [1, 5], 700, 3),
        proc(7310, 'music.exe', t, [0.5, 2], 240),
        proc(812, 'explorer.exe', t, [0, 1.5], 180),
    ]
    if (has('processes')) s.processes = list
    if (has('self')) s.self = tree(list[1])
    if (pid != null) s.follow = tree(list.find(p => p.pid === pid) ?? { ...list[0], pid })
    return s
}

/** A WidgetMonitor giving sample readings (no permission, nothing read). */
export function sampleMonitor(): WidgetMonitor {
    let n = 0
    return {
        info: async () => ({ ok: true as const, available: true, info: INFO }),
        watch: async (opts: MonitorWatchOptions, first?: (s: MonitorSample) => void) => {
            const samples = new Set<(s: MonitorSample) => void>(first ? [first] : [])
            const endedFns = new Set<(reason: string) => void>()
            let sets: readonly MonitorSet[] = [...opts.sets]
            let pid: number | null = opts.pid ?? null
            let intervalMs = Math.max(500, opts.intervalMs ?? 1000)
            let ended = false
            const tick = () => { const s = sampleAt(sets, pid); for (const fn of [...samples]) { try { fn(s) } catch (err) { console.warn('[monitor] sample', err) } } }
            let timer = setInterval(tick, intervalMs)
            setTimeout(tick, 0)
            const watch: MonitorWatch = {
                id: `sample-${++n}`,
                get sets() { return sets },
                get intervalMs() { return intervalMs },
                get pid() { return pid },
                get ended() { return ended },
                change: async (o: MonitorWatchOptions) => {
                    sets = [...o.sets]; pid = o.pid ?? null
                    const next = Math.max(500, o.intervalMs ?? intervalMs)
                    if (next !== intervalMs) { intervalMs = next; clearInterval(timer); timer = setInterval(tick, intervalMs) }
                    return { ok: true as const }
                },
                stop: async () => {
                    if (ended) return
                    ended = true
                    clearInterval(timer)
                    for (const fn of [...endedFns]) fn('stopped')
                    samples.clear(); endedFns.clear()
                },
                onSample: (fn: (s: MonitorSample) => void) => { samples.add(fn); return () => { samples.delete(fn) } },
                onEnded: (fn: (reason: string) => void) => { endedFns.add(fn); return () => { endedFns.delete(fn) } },
            }
            return { ok: true as const, watch }
        },
    }
}
