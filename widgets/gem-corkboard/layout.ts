// widgets/corkboard/layout.ts
//
// WHERE THINGS GO ON A BOARD (0.1.0). A view (a board, or a group opened) is one tall grid of `cols` columns, shown
// a page of `rows` rows at a time: rows 0..rows-1 are page 1, and so on. Dragging and resizing are GEM Shell's own
// (0.8.0: useGridArrange with its pages, Board.vue); what this file adds:
//   - pages: nothing straddles two pages;
//   - the widget changing width: positions are kept for the column count they were made with, and re-flowed in
//     reading order when the board shows another count (nothing saved until the user moves something);
//   - free places (Alt): fractions of cells on a page, outside the engine (they may overlap).
// 0.2.5: the grid is twice as fine (model GRID): the same columns as 0.2.4 split in two, each way. Items are 1 × 1 up
// to a whole page; new ones are DEF_SPAN × DEF_SPAN.
// Pure: no DOM.
import type { GridRect } from 'gexplorer/widgets'
import { GRID, DEF_SPAN, clamp, type Place } from './model'

export type Geometry = {
    cols: number
    /** Rows per page. */
    rows: number
    /** A cell's side, px. */
    cell: number
    /** Where the grid starts in the board, px (centred horizontally; below the group's bar). */
    ox: number
    oy: number
    /** The whole board is cramped (a 0.2.4 cell under 118 px). 0.2.5: each card also picks what it shows by its size. */
    icon: boolean
}
export type FreeSpot = { page: number; x: number; y: number; w: number; h: number }
export type ViewLayout = { rects: Map<string, GridRect>; free: Map<string, FreeSpot>; pages: number }

/** The grid for a board W × H px (top: a bar above the grid; bottom: the pager's room). */
export function measure(W: number, H: number, top = 0, bottom = 30): Geometry {
    const w = Math.max(120, W), h = Math.max(120, H - top - bottom)
    let cols = Math.max(2, Math.round(w / 165)), cell = w / cols, rows = Math.floor(h / cell)
    if (rows < 1) { cell = Math.max(64, h - 4); cols = Math.max(1, Math.floor(w / cell)); rows = 1 }
    // 0.2.5: the 0.2.4 cells split in two each way (a converted board looks as it did); the rows fill the height
    const icon = cell < 118
    cell /= GRID; cols *= GRID; rows = Math.max(1, Math.floor(h / cell))
    return { cols, rows, cell, ox: (w - cols * cell) / 2, oy: top, icon }
}

export const pageOf = (r: GridRect, rows: number) => Math.floor(r.row / rows)
const straddles = (r: GridRect, rows: number) => Math.floor(r.row / rows) !== Math.floor((r.row + r.rowSpan - 1) / rows)
const key = (c: number, r: number) => c + ',' + r

function fits(occ: Set<string>, r: GridRect, cols: number, rows: number): boolean {
    if (r.col < 0 || r.row < 0 || r.col + r.colSpan > cols || straddles(r, rows)) return false
    for (let y = r.row; y < r.row + r.rowSpan; y++) for (let x = r.col; x < r.col + r.colSpan; x++) if (occ.has(key(x, y))) return false
    return true
}
function occupy(occ: Set<string>, r: GridRect) {
    for (let y = r.row; y < r.row + r.rowSpan; y++) for (let x = r.col; x < r.col + r.colSpan; x++) occ.add(key(x, y))
}
/** The first free spot of colSpan × rowSpan from `fromRow`, reading order, never across a page line. */
function firstFree(occ: Set<string>, cols: number, rows: number, colSpan: number, rowSpan: number, fromRow: number): GridRect {
    for (let row = Math.max(0, fromRow); ; row++)
        for (let col = 0; col + colSpan <= cols; col++) {
            const r = { col, row, colSpan, rowSpan }
            if (fits(occ, r, cols, rows)) return r
        }
}
/** 0.2.5: any size from 1 × 1 to the page. */
const spanFor = (r: { colSpan: number; rowSpan: number }, cols: number, rows: number) => ({
    colSpan: clamp(Math.round(r.colSpan), 1, Math.max(1, cols)),
    rowSpan: clamp(Math.round(r.rowSpan), 1, Math.max(1, rows)),
})

/**
 * Where each item of a view shows now. Items on the grid keep their rect when it is still valid for these
 * columns and pages; the others (another column count, a page line crossed, an overlap) are placed in reading
 * order. Every rect is whole cells, inside the columns, on one page, none overlapping.
 */
export function layoutView(items: readonly { id: string; place: Place }[], storedCols: number, cols: number, rows: number): ViewLayout {
    const rects = new Map<string, GridRect>(), free = new Map<string, FreeSpot>()
    const occ = new Set<string>()
    const grid = items.filter((i): i is { id: string; place: { rect: GridRect } } => 'rect' in i.place)
        .map((i, n) => ({ id: i.id, r: i.place.rect, n }))
        .sort((a, b) => (a.r.row - b.r.row) || (a.r.col - b.r.col) || (a.n - b.n))
    const sameCols = storedCols === cols
    const later: typeof grid = []
    for (const g of grid) {
        const s = spanFor(g.r, cols, rows)
        const r = { col: clamp(g.r.col, 0, cols - s.colSpan), row: Math.max(0, g.r.row), ...s }
        if (sameCols && fits(occ, r, cols, rows)) { occupy(occ, r); rects.set(g.id, r) }
        else later.push(g)
    }
    for (const g of later) {
        const s = spanFor(g.r, cols, rows)
        const from = sameCols ? Math.floor(Math.max(0, g.r.row) / rows) * rows : 0
        const r = firstFree(occ, cols, rows, s.colSpan, s.rowSpan, from)
        occupy(occ, r); rects.set(g.id, r)
    }
    let pages = 1
    for (const r of rects.values()) pages = Math.max(pages, pageOf(r, rows) + 1)
    for (const i of items) {
        if (!('free' in i.place)) continue
        const f = i.place.free
        const s = spanFor({ colSpan: f.w ?? DEF_SPAN, rowSpan: f.h ?? DEF_SPAN }, cols, rows)
        const spot = { page: Math.max(0, Math.floor(f.page)), x: clamp(f.x, 0, Math.max(0, cols - s.colSpan)), y: clamp(f.y, 0, Math.max(0, rows - s.rowSpan)), w: s.colSpan, h: s.rowSpan }
        free.set(i.id, spot)
        pages = Math.max(pages, spot.page + 1)
    }
    return { rects, free, pages }
}

/**
 * A spot for a new item (DEF_SPAN × DEF_SPAN unless `span` says otherwise; never larger than a page): `want` when
 * free, else the first free on its page, else on the pages after. 0.2.5: `want` is the cell under the pointer; the
 * item is placed with that cell inside it when it can be (the board's right and its page's bottom move it back).
 */
export function placeNew(rects: Map<string, GridRect>, cols: number, rows: number, page: number, want?: { col: number; row: number }, span?: { colSpan: number; rowSpan: number }): GridRect {
    const occ = new Set<string>()
    for (const r of rects.values()) occupy(occ, r)
    const s = spanFor(span ?? { colSpan: DEF_SPAN, rowSpan: DEF_SPAN }, cols, rows)
    if (want) {
        const top = Math.floor(Math.max(0, want.row) / rows) * rows
        const r = { col: clamp(want.col, 0, cols - s.colSpan), row: clamp(want.row, top, top + rows - s.rowSpan), ...s }
        if (fits(occ, r, cols, rows)) return r
    }
    return firstFree(occ, cols, rows, s.colSpan, s.rowSpan, Math.max(0, page) * rows)
}

/** The cell under a point of the board (px), on page `page`: column, and row of the tall grid. */
export function cellAt(g: Geometry, page: number, x: number, y: number): { col: number; row: number } {
    return {
        col: clamp(Math.floor((x - g.ox) / g.cell), 0, g.cols - 1),
        row: page * g.rows + clamp(Math.floor((y - g.oy) / g.cell), 0, g.rows - 1),
    }
}
