import { StrictMode } from 'react'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { useResolveUnderlaysOnOpen } from './use-resolve-underlays'
import type { NotifyUser } from './notify-user'
import type { AssetCache } from '../../bridge'
import type { SceneGraph, UnderlaySceneNode } from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const CONTENT_HASH = 'sha256-abc'
const SECOND_CONTENT_HASH = 'sha256-def'
const SAVED_BYTES = new Uint8Array([137, 80, 78, 71])
const DECODED_SIZE = { width: 1, height: 1 }
const NO_BYTES = undefined

function savedUnderlay(contentHash: string): UnderlaySceneNode {
  return sceneNode<UnderlaySceneNode>({
    id: `underlay:${contentHash}`,
    kind: 'underlay',
    floorId: 'f',
    source: { kind: 'raster', image: { scope: 'project', contentHash } },
    width: 800,
    height: 600,
    placement: { offset: { x: 0, y: 0 }, millimetersPerPixel: 10, rotation: 0 },
    opacity: 1,
    visible: true,
  })
}

// A reopened project: placed raster underlays whose pixels are expected to come
// back out of the asset cache under each node's content hash. Each call hands
// back a fresh graph object so a re-render looks like a graph change.
function graphWithSavedUnderlays(...contentHashes: string[]): SceneGraph {
  return sceneGraph({ underlays: contentHashes.map(savedUnderlay) })
}

function graphWithSavedUnderlay(): SceneGraph {
  return graphWithSavedUnderlays(CONTENT_HASH)
}

// Stands in for the browser's raster decoder, which jsdom does not provide.
function stubDecoder(decode: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('createImageBitmap', decode)
}

// Opens the project with the given bytes stored (or nothing stored at all), and
// hands back what the user can observe: what they were told, what was decoded
// into the bitmap cache, and how often the stored bytes were asked for.
function openProjectWith(storedBytes: Uint8Array | undefined) {
  return openProjectReading(vi.fn().mockResolvedValue(storedBytes))
}

// The same, with the read of the stored bytes and the surroundings of the hook in the test's hands.
function openProjectReading(
  get: ReturnType<typeof vi.fn>,
  options: { graph?: SceneGraph; wrapper?: typeof StrictMode } = {},
) {
  const { graph: openedGraph = graphWithSavedUnderlay(), ...surroundings } = options
  const assets = { get } as unknown as AssetCache
  const cache = new Map<string, ImageBitmap>()
  const notify = vi.fn<NotifyUser>()

  const view = renderHook(
    ({ graph }: { graph: SceneGraph }) =>
      useResolveUnderlaysOnOpen({ graph, assets, cache, notify }),
    { ...surroundings, initialProps: { graph: openedGraph } },
  )

  return { get, cache, notify, view }
}

// A read of the stored bytes that runs until the test lets it answer, by default that nothing is stored.
function heldRead(storedBytes: Uint8Array | undefined = NO_BYTES) {
  let release!: () => void
  const read = new Promise<Uint8Array | undefined>((resolve) => {
    release = () => resolve(storedBytes)
  })
  const answer = () => act(async () => release())
  return { get: vi.fn().mockReturnValue(read), answer }
}

// A decode that runs until the test lets it finish.
function heldDecode() {
  let release!: () => void
  const bitmap = new Promise((resolve) => {
    release = () => resolve(DECODED_SIZE)
  })
  const decode = vi.fn().mockReturnValue(bitmap)
  stubDecoder(decode)
  return { decode, finish: () => act(async () => release()) }
}

// Lets whatever the latest render scheduled run to completion, so a repeated
// lookup or a repeated report would have landed before it is counted.
async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
  })
}

describe('useResolveUnderlaysOnOpen', () => {
  it('tells the user an underlay image is missing when the project stored no bytes for it', async () => {
    const { notify, view } = openProjectWith(NO_BYTES)

    await waitFor(() => expect(notify).toHaveBeenCalledTimes(1))

    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/underlay/i))
    expect(view.result.current).toBe(0)
  })

  it('reports a missing underlay image once however often the graph changes afterwards', async () => {
    const { get, notify, view } = openProjectWith(NO_BYTES)
    await waitFor(() => expect(notify).toHaveBeenCalledTimes(1))

    view.rerender({ graph: graphWithSavedUnderlay() })
    await settle()

    expect(notify).toHaveBeenCalledTimes(1)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('tells the user an underlay image is unreadable when its stored bytes will not decode', async () => {
    stubDecoder(vi.fn().mockRejectedValue(new Error('bad image')))

    const { notify, view } = openProjectWith(SAVED_BYTES)

    await waitFor(() => expect(notify).toHaveBeenCalledTimes(1))

    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/underlay/i))
    expect(view.result.current).toBe(0)
  })

  it('caches the decoded underlay and repaints without telling the user anything', async () => {
    stubDecoder(vi.fn().mockResolvedValue(DECODED_SIZE))

    const { cache, notify, view } = openProjectWith(SAVED_BYTES)

    await waitFor(() => expect(view.result.current).toBe(1))

    expect(cache.has(CONTENT_HASH)).toBe(true)
    expect(notify).not.toHaveBeenCalled()
  })

  it('says nothing when the read answers after the hook unmounted', async () => {
    const { get, answer } = heldRead()
    const { notify, view } = openProjectReading(get)

    view.unmount()
    await answer()

    expect(notify).not.toHaveBeenCalled()
  })

  it('asks for no further image after the hook unmounted', async () => {
    const { decode, finish } = heldDecode()
    const get = vi.fn().mockResolvedValue(SAVED_BYTES)
    const graph = graphWithSavedUnderlays(CONTENT_HASH, SECOND_CONTENT_HASH)
    const { view } = openProjectReading(get, { graph })
    await waitFor(() => expect(decode).toHaveBeenCalledTimes(1))

    view.unmount()
    await finish()
    await settle()

    expect(get).toHaveBeenCalledTimes(1)
    expect(decode).toHaveBeenCalledTimes(1)
  })

  it('does not decode an image whose bytes arrive after the hook unmounted', async () => {
    const { decode } = heldDecode()
    const { get, answer } = heldRead(SAVED_BYTES)
    const { view } = openProjectReading(get)

    view.unmount()
    await answer()

    expect(get).toHaveBeenCalledTimes(1)
    expect(decode).not.toHaveBeenCalled()
  })

  it('still reports the missing image when the graph changed while the read ran', async () => {
    const { get, answer } = heldRead()
    const { notify, view } = openProjectReading(get)

    view.rerender({ graph: graphWithSavedUnderlay() })
    await answer()

    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('reports the missing image under StrictMode, which mounts the effects twice', async () => {
    const { get, answer } = heldRead()
    const { notify } = openProjectReading(get, { wrapper: StrictMode })

    await answer()

    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('repaints for an underlay image that arrives after the graph changed', async () => {
    stubDecoder(vi.fn().mockResolvedValue(DECODED_SIZE))
    const { get, answer } = heldRead(SAVED_BYTES)
    const { cache, view } = openProjectReading(get)

    view.rerender({ graph: graphWithSavedUnderlay() })
    await answer()

    await waitFor(() => expect(cache.has(CONTENT_HASH)).toBe(true))
    await waitFor(() => expect(view.result.current).toBe(1))
  })

  it('repaints for a stored underlay image under StrictMode', async () => {
    stubDecoder(vi.fn().mockResolvedValue(DECODED_SIZE))
    const { get, answer } = heldRead(SAVED_BYTES)
    const { cache, view } = openProjectReading(get, { wrapper: StrictMode })

    await answer()

    await waitFor(() => expect(cache.has(CONTENT_HASH)).toBe(true))
    await waitFor(() => expect(view.result.current).toBe(1))
  })
})
