import assert from 'node:assert/strict'
import test from 'node:test'
import { cleanScanIndex, diffFolders, FULL_SCAN_MS, indexFor, loadScanIndex, needsFullScan, nothingChanged, parentFolderKey, saveScanIndex, SCAN_INDEX_STORE, type IndexedFolder, type ScanIndex } from '../scan-index.ts'
import { createVideoScan, type FolderPort, type ScannedVideo } from '../scanner.ts'

// A small tree: D:\Movies (root) with a film, and D:\Movies\Series with an episode.
type Tree = Record<string, { modified: number; files: string[]; dirs: string[] }>
const tree = (): Tree => ({
  'D:\\Movies': { modified:100, files:['Alien.mkv', 'Alien.jpg'], dirs:['Series'] },
  'D:\\Movies\\Series': { modified:200, files:['Show S01E01.mkv'], dirs:[] },
})

function port(t: Tree, listed: string[]): FolderPort {
  const key = (p: string) => p.toLowerCase()
  const find = (p: string) => Object.entries(t).find(([k]) => key(k) === key(p))?.[1]
  return {
    async list(path) {
      listed.push(path)
      const f = find(path)
      if (!f) throw new Error('not found')
      return [
        ...f.dirs.map(name => ({ Name:name, FullPath:`${path}\\${name}`, Kind:'dir', Ext:'', Size:null, ModifiedAt:f.modified } as any)),
        ...f.files.map(name => ({ Name:name, FullPath:`${path}\\${name}`, Kind:'file', Ext:name.slice(name.lastIndexOf('.')), Size:1000, ModifiedAt:5 } as any)),
      ]
    },
    async mediaInfo(paths) { return paths.map(path => ({ path, durationMs:60_000 })) },
    async dates(paths) {
      return paths.map(path => { const f = find(path); return { path, exists:!!f, isDir:!!f, modified:f?.modified ?? null } })
    },
  }
}

async function run(p: FolderPort, roots: string[], previous: ScannedVideo[] = [], seed?: { unchanged: IndexedFolder[]; changed: IndexedFolder[] }) {
  const scan = createVideoScan(p, roots, previous, undefined, seed)
  return (await scan.step()).result!
}

async function firstScan(t: Tree) {
  const result = await run(port(t, []), ['D:\\Movies'])
  return { fullAt:Date.now(), savedAt:Date.now(), folders:result.folders!, videos:result.videos, warnings:[], truncated:false } satisfies ScanIndex
}

async function rescan(t: Tree, index: ScanIndex, listed: string[]) {
  const p = port(t, listed)
  const diff = diffFolders(index.folders, await p.dates!(index.folders.map(f => f.path)))
  if (nothingChanged(diff, ['D:\\Movies'])) return null
  return run(p, ['D:\\Movies'], index.videos, { unchanged:diff.unchanged, changed:diff.changed })
}

test('a full scan dates every folder it lists', async () => {
  const index = await firstScan(tree())
  assert.deepEqual(index.folders.map(f => [f.path, f.modifiedAt, f.depth]), [['D:\\Movies', 100, 0], ['D:\\Movies\\Series', 200, 1]])
  assert.equal(index.videos.length, 2)
  assert.equal(index.videos.find(v => v.name === 'Alien.mkv')?.coverPath, 'D:\\Movies\\Alien.jpg')
})

test('nothing changed: nothing listed', async () => {
  const t = tree()
  const index = await firstScan(t)
  const listed: string[] = []
  assert.equal(await rescan(t, index, listed), null)
  assert.deepEqual(listed, [])
})

test('a new file: only its folder listed, the others keep their videos and details', async () => {
  const t = tree()
  const index = await firstScan(t)
  t['D:\\Movies\\Series'].files.push('Show S01E02.mkv')
  t['D:\\Movies\\Series'].modified = 300
  const listed: string[] = []
  let asked: string[] = []
  const p = port(t, listed)
  const media = p.mediaInfo!
  p.mediaInfo = async paths => { asked = asked.concat(paths); return media(paths) }
  const diff = diffFolders(index.folders, await p.dates!(index.folders.map(f => f.path)))
  const result = (await createVideoScan(p, ['D:\\Movies'], index.videos, undefined, { unchanged:diff.unchanged, changed:diff.changed }).step()).result!
  assert.deepEqual(listed, ['D:\\Movies\\Series'])
  assert.deepEqual(result.videos.map(v => v.name).sort(), ['Alien.mkv', 'Show S01E01.mkv', 'Show S01E02.mkv'])
  assert.deepEqual(asked, ['D:\\Movies\\Series\\Show S01E02.mkv'])
  assert.equal(result.full, false)
  assert.equal(result.folders!.find(f => f.path === 'D:\\Movies\\Series')?.modifiedAt, 300)
  assert.equal(result.videos.find(v => v.name === 'Alien.mkv')?.probe?.durationMs, 60_000)
})

test('a new subfolder: its parent listed, then it, walked whole', async () => {
  const t = tree()
  const index = await firstScan(t)
  t['D:\\Movies'].dirs.push('New')
  t['D:\\Movies'].modified = 400
  t['D:\\Movies\\New'] = { modified:401, files:['Arrival.mp4'], dirs:['Deeper'] }
  t['D:\\Movies\\New\\Deeper'] = { modified:402, files:['Deep.mkv'], dirs:[] }
  const listed: string[] = []
  const result = (await rescan(t, index, listed))!
  assert.deepEqual(listed, ['D:\\Movies', 'D:\\Movies\\New', 'D:\\Movies\\New\\Deeper'])
  assert.deepEqual(result.videos.map(v => v.name).sort(), ['Alien.mkv', 'Arrival.mp4', 'Deep.mkv', 'Show S01E01.mkv'])
  assert.equal(result.folders!.find(f => f.path === 'D:\\Movies\\New\\Deeper')?.depth, 2)
})

test('a removed folder: its videos gone, its parent listed', async () => {
  const t = tree()
  const index = await firstScan(t)
  delete t['D:\\Movies\\Series']
  t['D:\\Movies'].dirs = []
  t['D:\\Movies'].modified = 500
  const listed: string[] = []
  const result = (await rescan(t, index, listed))!
  assert.deepEqual(listed, ['D:\\Movies'])
  assert.deepEqual(result.videos.map(v => v.name), ['Alien.mkv'])
  assert.deepEqual(result.folders!.map(f => f.path), ['D:\\Movies'])
})

test('a file overwritten in place (folder date unchanged) is left for the daily full scan', async () => {
  const t = tree()
  const index = await firstScan(t)
  const listed: string[] = []
  assert.equal(await rescan(t, index, listed), null)
  assert.equal(needsFullScan({ ...index, fullAt:Date.now() - FULL_SCAN_MS }, Date.now()), true)
  assert.equal(needsFullScan(index, Date.now()), false)
})

test('a folder that could not be read is listed again next time', async () => {
  const t = tree()
  const p = port(t, [])
  const list = p.list
  p.list = async path => { if (path.endsWith('Series')) throw new Error('denied'); return list(path) }
  const result = await run(p, ['D:\\Movies'])
  assert.equal(result.folders!.find(f => f.path.endsWith('Series'))?.modifiedAt, null)
  const diff = diffFolders(result.folders!, await port(t, []).dates!(result.folders!.map(f => f.path)))
  assert.deepEqual(diff.changed.map(f => f.path), ['D:\\Movies\\Series'])
})

test('a source added: only it is walked; a source removed: left out', async () => {
  const t = tree()
  t['E:\\Films'] = { modified:1, files:['Heat.mkv'], dirs:[] }
  const index = await firstScan(t)
  const p = port(t, [])
  const listed: string[] = []
  const p2 = port(t, listed)
  const diff = diffFolders(index.folders, await p.dates!(index.folders.map(f => f.path)))
  assert.equal(nothingChanged(diff, ['D:\\Movies', 'E:\\Films']), false)
  const result = (await createVideoScan(p2, ['D:\\Movies', 'E:\\Films'], index.videos, undefined, { unchanged:diff.unchanged, changed:diff.changed }).step()).result!
  assert.deepEqual(listed, ['E:\\Films'])
  assert.equal(result.videos.length, 3)
  const both = { ...index, folders:result.folders!, videos:result.videos }
  const only = indexFor(both, ['E:\\Films'])!
  assert.deepEqual(only.videos.map(v => v.name), ['Heat.mkv'])
  assert.equal(indexFor(both, ['F:\\Nothing']), null)
})

test('parent folders and keys', () => {
  assert.equal(parentFolderKey('D:\\Movies\\Alien.mkv'), 'd:\\movies')
  assert.equal(parentFolderKey('D:\\Alien.mkv'), 'd:')
  assert.equal(parentFolderKey('\\\\nas\\share\\a.mkv'), '\\\\nas\\share')
})

test('the index is saved per owner, and a damaged one is left out', async () => {
  const index = await firstScan(tree())
  let saved: unknown = { version:1, byOwner:{ other:{ junk:true } } }
  const storage = {
    configRead:async () => saved,
    configWrite:async (name: string, value: unknown) => { assert.equal(name, SCAN_INDEX_STORE); saved = value },
  } as any
  await saveScanIndex(storage, 'club1', index)
  const back = await loadScanIndex(storage, 'club1')
  assert.deepEqual(back?.folders, index.folders)
  assert.equal(back?.videos.length, 2)
  assert.equal(await loadScanIndex(storage, 'other'), null)
  assert.equal(cleanScanIndex({ fullAt:1, folders:[{ path:5 }], videos:[] }), null)
})
