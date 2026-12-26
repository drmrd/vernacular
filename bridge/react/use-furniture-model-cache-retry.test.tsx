import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ReactNode } from 'react'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FurnitureSceneNode, SceneGraph } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import type { UserLibrary } from '../../session'
import { useFurnitureModelCache } from './use-furniture-model-cache'
import { UserAssetSourceProvider } from './user-asset-source-context'

const CUBE_GLB = resolve(dirname(fileURLToPath(import.meta.url)), '../../e2e/fixtures/cube.glb')
const CUBE = new Uint8Array(readFileSync(CUBE_GLB))

// A registry that records every read, holds it behind a gate, and resolves only the files it has.
const stand = vi.hoisted(() => {
  const files = new Map<string, Uint8Array>()
  const reads: string[] = []
  const gate = { opened: Promise.resolve() }
  const registry = {
    resolve: async ({ contentHash }: { contentHash: string }) => {
      reads.push(contentHash)
      await gate.opened
      const bytes = files.get(contentHash)
      return bytes === undefined ? { outcome: 'missing' } : { outcome: 'resolved', bytes }
    },
  }
  return { files, reads, gate, registry }
})
vi.mock('./asset-registry-context', () => ({ useAssetRegistry: () => stand.registry }))

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  stand.files.clear()
  stand.reads.length = 0
  stand.gate.opened = Promise.resolve()
  vi.restoreAllMocks()
})

function piece(id: string, contentHash: string, floorId = 'g'): FurnitureSceneNode {
  const corner = { x: 0, y: 0 }
  return sceneNode<FurnitureSceneNode>({
    id: `furniture:${id}`,
    kind: 'furniture',
    floorId,
    footprintCorners: [corner, corner, corner, corner],
    elevationZ: 0,
    height: 800,
    assetRef: { scope: 'user', contentHash },
  })
}

const sceneOf = (...furniture: FurnitureSceneNode[]): SceneGraph => sceneGraph({ furniture })

const LAMP = piece('a', 'lamp')
const SECOND_LAMP = piece('b', 'lamp')
const UPSTAIRS_LAMP = piece('c', 'lamp', 'u')
const UPSTAIRS_SOFA = piece('s', 'sofa', 'u')

function standInLibrary() {
  const listeners = new Set<(contentHash: string) => void>()
  const library: UserLibrary = {
    put: () => Promise.reject(new Error('the hook puts no file')),
    onAdded: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
  const report = (hash: string) => act(() => listeners.forEach((listener) => listener(hash)))
  return { library, listeners, report }
}

function showGraph(graph: SceneGraph, { provided = true, strict = false } = {}) {
  const library = standInLibrary()
  const wrapper = ({ children }: { children: ReactNode }) =>
    provided ? (
      <UserAssetSourceProvider source={library.library}>{children}</UserAssetSourceProvider>
    ) : (
      <>{children}</>
    )
  const view = renderHook(useFurnitureModelCache, {
    initialProps: graph,
    wrapper,
    reactStrictMode: strict,
  })
  const status = (hash: string) => view.result.current.lookup.get(hash)?.status
  return {
    library,
    status,
    unmount: view.unmount,
    show: (next: SceneGraph) => view.rerender(next),
    reaches: (hash: string, wanted: string) => waitFor(() => expect(status(hash)).toBe(wanted)),
  }
}

const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 0)))

/** Holds every read that begins from now on, until the returned function is called. */
function closeGate() {
  let open = () => {}
  stand.gate.opened = new Promise<void>((done) => {
    open = done
  })
  return () => open()
}

async function showEach(view: ReturnType<typeof showGraph>, ...graphs: SceneGraph[]) {
  for (const graph of graphs) {
    view.show(graph)
    await settle()
  }
}

const goOnline = () =>
  act(() => {
    window.dispatchEvent(new Event('online'))
  })

describe('useFurnitureModelCache when the library reports a file', () => {
  it('gives the pieces of a missing model that model, with one load', async () => {
    const view = showGraph(sceneOf(LAMP, SECOND_LAMP))
    await view.reaches('lamp', 'failed')
    stand.files.set('lamp', CUBE)

    view.library.report('lamp')

    await view.reaches('lamp', 'ready')
    expect(stand.reads).toEqual(['lamp', 'lamp'])
  })

  it('loads nothing when the file is another one', async () => {
    const view = showGraph(sceneOf(LAMP))
    await view.reaches('lamp', 'failed')

    view.library.report('rug')
    await settle()

    expect(stand.reads).toEqual(['lamp'])
  })
})

describe('useFurnitureModelCache when a new piece is placed', () => {
  it('asks once more for a failed model, once for pieces placed together', async () => {
    const view = showGraph(sceneOf(LAMP))
    await view.reaches('lamp', 'failed')

    await showEach(view, sceneOf(LAMP, SECOND_LAMP))
    expect(stand.reads).toHaveLength(2)

    await showEach(view, sceneOf(LAMP, SECOND_LAMP, piece('d', 'lamp'), piece('e', 'lamp')))
    expect(stand.reads).toHaveLength(3)
  })

  it('reads the file once for a new piece whose model was never asked for', async () => {
    const view = showGraph(sceneOf())

    await showEach(view, sceneOf(LAMP))

    expect(stand.reads).toEqual(['lamp'])
  })

  it('reads the file once when a piece arrives while its model loads and then fails', async () => {
    const open = closeGate()
    const view = showGraph(sceneOf(LAMP))
    view.show(sceneOf(LAMP, SECOND_LAMP))

    open()
    await settle()

    await view.reaches('lamp', 'failed')
    expect(stand.reads).toEqual(['lamp'])
  })
})

describe('useFurnitureModelCache when the pieces stay the same', () => {
  it.each([
    ['the first graph', sceneOf(LAMP, SECOND_LAMP)],
    ['a graph that follows an empty one', sceneOf()],
  ])('asks nothing on moves, renames, and removals after %s', async (_name, first) => {
    const project = sceneOf(LAMP, SECOND_LAMP)
    const view = showGraph(first)
    await showEach(view, project)

    const moved = sceneOf({ ...LAMP, elevationZ: 500 }, SECOND_LAMP)
    const renamed = sceneOf({ ...LAMP, name: 'Reading lamp' }, SECOND_LAMP)
    await showEach(view, project, moved, renamed, sceneOf(LAMP), project)

    expect(stand.reads).toEqual(['lamp'])
  })

  it('asks nothing when the view leaves the floor of a failed model and comes back', async () => {
    const ground = sceneOf(LAMP)
    const view = showGraph(ground)
    await settle()

    await showEach(view, sceneOf(UPSTAIRS_SOFA), ground, sceneOf(LAMP, UPSTAIRS_SOFA), ground)

    expect(stand.reads).toEqual(['lamp', 'sofa'])
  })

  it('asks once when a floor never shown before has a piece of the failed model', async () => {
    const ground = sceneOf(LAMP)
    const upper = sceneOf(UPSTAIRS_LAMP)
    const view = showGraph(ground)
    await settle()

    await showEach(view, upper)
    expect(stand.reads).toHaveLength(2)

    await showEach(view, ground, upper)
    expect(stand.reads).toHaveLength(2)
  })
})

describe('useFurnitureModelCache when the browser is online again', () => {
  it('asks again for every failed model, one on a floor not shown included', async () => {
    const view = showGraph(sceneOf(LAMP))
    await showEach(view, sceneOf(UPSTAIRS_SOFA))
    stand.files.set('lamp', CUBE)

    goOnline()
    await settle()

    await view.reaches('lamp', 'ready')
    expect([...stand.reads].sort()).toEqual(['lamp', 'lamp', 'sofa', 'sofa'])
  })

  it('asks again for a model whose load was running then and fails afterward', async () => {
    const failFirstRead = closeGate()
    const view = showGraph(sceneOf(LAMP))
    await settle()
    goOnline()
    const answerSecondRead = closeGate()

    failFirstRead()
    await settle()
    expect(stand.reads).toEqual(['lamp', 'lamp'])
    stand.files.set('lamp', CUBE)
    answerSecondRead()

    await view.reaches('lamp', 'ready')
  })

  it('asks again where there is no user library', async () => {
    const view = showGraph(sceneOf(LAMP), { provided: false })
    await view.reaches('lamp', 'failed')
    stand.files.set('lamp', CUBE)

    goOnline()

    await view.reaches('lamp', 'ready')
  })

  it('reads a file that cannot be parsed once for each event, never in a loop', async () => {
    stand.files.set('lamp', Uint8Array.of(1, 2, 3))
    const view = showGraph(sceneOf(LAMP))
    await view.reaches('lamp', 'failed')

    const events = [
      () => view.library.report('lamp'),
      goOnline,
      () => view.show(sceneOf(LAMP, SECOND_LAMP)),
    ]
    for (const [index, happen] of events.entries()) {
      happen()
      await view.reaches('lamp', 'failed')
      await settle()
      expect(stand.reads).toHaveLength(index + 2)
    }
  })
})

describe('useFurnitureModelCache listening', () => {
  it('listens to the library and the browser only while it is mounted', () => {
    const added = vi.spyOn(window, 'addEventListener')
    const removed = vi.spyOn(window, 'removeEventListener')
    const view = showGraph(sceneOf(), { strict: true })
    expect(view.library.listeners.size).toBe(1)

    view.unmount()

    expect(view.library.listeners.size).toBe(0)
    const online = (calls: typeof added.mock.calls) =>
      calls.filter(([type]) => type === 'online').map(([, listener]) => listener)
    expect(online(added.mock.calls)).not.toEqual([])
    expect(online(removed.mock.calls)).toEqual(online(added.mock.calls))
  })
})
