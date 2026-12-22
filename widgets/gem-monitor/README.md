# GEM Monitor

Your computer's resources, live: the processor (each core), memory, disks, network and graphics card, the programs
that use them, and what GEM Shell itself uses. Brass valve gauges, graphs of the last two minutes.

## Places

- **Toolbar:** a small gauge and the numbers you choose. **Right-click** it to pick them (this copy only): Processor,
  Memory, Graphics card, Disks, Network, GEM Shell itself, and "The cores, one bar each" (a strip that shows at a
  glance whether the work is spread out or one core is pegged). **Click** it for the details; **📌** pins them as a
  window that stays while you work (the button then brings it back; its place and size are kept).
- **Hub grid:** tiles: gauges (CPU, memory, GPU, GEM Shell), graphs (CPU, memory, GPU, disks, network, GEM Shell's
  CPU and memory; what each one is about is written faintly along its top: the processor's name, the memory in use…),
  the cores, the busiest programs and GEM Shell's processes.
  - **Pages:** several layouts, switched with the pills in the bar on top (← → too). The usual two: *Overview* and
    *GEM Shell*. Only the page shown is read.
  - **✎** arranges: drag a tile to move it (the others make room, as in a hub), its corner to resize it (a graph can
    be as narrow as a gauge), **×** removes it. **＋** lists the tiles, **✓** those on the page (pick one to remove
    it; a fainter ✓ and the page's colour: placed on another page). The bar then names, recolours (●), removes (🗑)
    or adds (**＋ Page**) pages.
  - **☰** (top right) opens the details over them; their **▦**, in the same spot, comes back. The rows share the height, so the usual tiles fit without a
    scrollbar.
  - Each copy keeps its own pages: two monitors in one hub can show different things, and share the readings.
- **Sidebar:** the details as a panel.
- **No scrollbars:** when the details don't fit (a narrow sidebar, a small window), they go in pages: the dots at
  the bottom, ‹ ›, the mouse wheel or Page Up / Page Down turn them. Processes shows as many rows as fit, page by page.
  Every card has the same size and fits one page: when its figures (or its disks, its network adapters) don't, they
  go in parts inside the card (● ○, or a click on the figures), so the gauge and the graph keep their place.
- **Rows that stay put:** in Processes, **❄** keeps every row in its place (the figures still change; new programs
  come at the end) until you click it again; the rows also stay put while the mouse is over the list.
- **I/O, not disk:** a program's read and write figures count every read and write (files, and the pipes between
  programs: Task Manager's I/O columns). The Disks card is the disks themselves.

## The details

- **Overview:** CPU (kernel share, each core), memory (in use, available, commit, cache, pools, processes, threads,
  handles), each GPU (per engine: 3D, copy, video; its memory; its temperature, power, clocks, memory activity and fan when
  its driver reports them, NVIDIA's today), disks (active %, read / write), network (in / out, link).
- **Temperatures (1.6.0):** CPU and GPU temperature gauges and a temperatures graph (CPU solid, GPU dashed) among the
  tiles; the CPU's only when the system reports one for the processor (else "Not reported", the other thermal zones
  named as such on the Overview's CPU card).
- **Kept across a tab switch (1.6.0):** the details open or not, their tab and pages, the processes' sort, filter,
  freeze and page.
- **Processes:** the busiest 200 of them, sorted by any column, filtered by name: CPU, memory, disk, GPU, API (1.7.0:
  the most telling graphics / compute API it loaded, all of them in the GPU %'s tooltip; loaded doesn't mean used),
  threads.
- **GEM Shell:** its own use, with each of its processes (its web view runs in processes of its own).
- **⏱** the refresh rate: every 0.5, 1, 2 or 5 seconds.
  - **Keep the graphs running in the background** (1.1.0, off by default): while a copy isn't on screen
    (its hub not shown), it goes on reading what the graphs draw (CPU, memory, GPU, disks, network, GEM Shell; not the
    process list), so the last two minutes are there when you come back. Off: the graphs start again from empty, as
    before. A recording always goes on regardless (its job's card).
  - 1.1.1: both are GEM Monitor's settings, for every copy: **Settings ▸ GEM Monitor ▸ Readings** shows them too, and
    either place changes them.

The details' tabs (1.0.3) are GEM Shell's tab strip: ← / → switch, and they scroll sideways when the details are
narrow.

## For gamers and developers

- **Follow a program:** in Processes, **◎** next to its name (or right-click it). It gets its own tab: CPU (of the
  whole computer and of one core), memory, GPU, disk, with the programs it started (a game's launcher, its
  anti-cheat…). When it ends: "Follow the next one" picks the new copy of it. In a hub: the *Followed program* tiles.
- **Measure a stretch:** drag across any graph: min, average, max and 95th percentile of that stretch (a snapshot:
  the graph keeps moving). A click or × clears it.
- **Record a run:** **⏺** in the details: 5 min, 15 min, 1 h or 4 h (the most); it stops itself at the limit.
  While it records: **⚑ Mark** (a marker on the report's graphs), **■ Stop**; the toolbar button shows its clock.
  Then **💾 Report…** (one self-contained web page: the figures, a graph per resource, each core, the followed
  program, the markers; it opens offline and prints) or **CSV…** (every sample, for a spreadsheet).
  It goes on when the monitor leaves the screen (another hub tab): its card in the operations tray shows the clock
  and **⚑ Mark**; the card's Stop ends it (what was recorded is kept). Finished while you were away: the card asks
  for your attention until you save it.

## Its look (skins, v1.3)

GEM Shell skins dress GEM Monitor (the widget contract; the starter's README, "Writing a widget's look"). Its `<style skin>`
block (Widget.vue) is its default skin, and it looks as it always did:

- **Colours** (Customize): `@colours monitor` (background, cards and tiles, text, lines, highlight, the frozen list),
  `graphs` (memory, graphics card, disks, network, very busy) and `gauge` (the brass, the dial, the ticks, the red zone,
  the needle). The graphs' and the gauge's are its own colours (`#hex`: the same in every theme). monitor.css reads them
  as `--gm-*`.
- **Slots** (`@slot`, the Skins page): `panel` (the details), `bar`, `card`, `tile` (state `dragging`), `table-head`,
  `banner`, `rec-bar` (`recording`, `done`), `measure` (a graph's measured stretch), `core` and `core-fill` (`warm`,
  `hot`), `tool-button` (`open`), `icon-button` (`on`) and its sub-slots `icon-button.record`, `.stop`, `.freeze`,
  `.clock` (`done`), `button`, `field`, `menu`, `menu-item` (`pointed`), `page` (`current`) and `page-dot` (`filled`):
  the tile pages' buttons, each in its page's colour (`page "A page's colour": data;`, a colour from data: the button
  sets `--my-page`, skin rules use it).
- **Tooltips** are GEM Shell's (`v-gem-tooltip`), never the browser's `title`: a figure that changes each second
  changes in the open tooltip, it doesn't flash.
- **Hover is a tint** (`-gem-tint`): it blends with every other state (an open toolbar button stays open under the
  pointer).
- **Each state is bound once** (`:data-gem-state`); monitor.css reads `[data-gem-state~="dragging"]`.

The details wear the skin in a popover or a pinned window too. The recording's card in the operations tray keeps the
colours as designed.

## Permissions

- **Performance:** the computer's numbers. **Processes:** the programs' names and use. Asked together, the first time.
- It never sees a file, a window or a command line, and can't change or stop anything.
- **Write:** only to save a recording, in the file you pick in the save dialog.
- **No waste:** GEM Shell reads only what is on screen (the toolbar's numbers; the tiles in a hub; a tab while it's open), once for every
  monitor.

## Arranging (1.5.0, 2026-12-16)

✎ is GEM Shell's `useGridArrange`, as in Edit Layout: the tile follows the pointer, a dashed outline shows where it
lands, the others wait until it rests, lean, then slide to the closest place. Resizing waits the same way; Esc cancels.

**Wide and tall places (1.8.0, 2026-12-22):** a page arranged on fewer columns than the place has is stretched across
all of them (each tile's edges mapped, so neighbours still touch), and rows grow up to 360 px, so a page fills a big
hub. Narrower than arranged, tiles shrink or move down as before (1.2.1). What's saved is the page as arranged.

**A layout per size (1.9.0, 2026-12-22):** each page keeps its tiles per size band (GEM Shell's `gridBandLayout`:
narrow up to 4 columns, medium to 8, wide), arranged on their own: ✎ saves to the size on screen; a size never arranged
shows the nearest one's, fitted. The usual pages add graphs as there's room: medium the memory graph; wide the GPU and
its graph, the CPU temperature, temperatures and the busiest programs (and, on the GEM Shell page, the busiest programs
beside GEM Shell's). A page from before keeps its tiles as the size they were arranged for; an unchanged usual page gets
the new ones; "Put the usual ones back" puts back all three.

**The details' Overview, wide (1.10.0, 2026-12-22):** CPU, memory and every GPU share one row that fills the width
(two per row when narrower), disks and network sit side by side when each has 420 px, and the cards grow with the
height up to 400 px, so their figures show more rows.

## Not yet

- Temperatures and frame rates (Windows needs administrator rights or the hardware's drivers for them).
- Linux (GEM Shell's side: `MONITOR-SHELL-ADDITIONS.md`, "Later").
