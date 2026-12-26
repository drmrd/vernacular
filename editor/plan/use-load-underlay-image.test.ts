import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { loadImageFile } from './use-load-underlay-image'
import type { AssetReference, DispatchOutcome, Underlay } from '../../core'
import { rejectedOutcome, SETTLED_OUTCOME } from './rejected-outcome-test-support'
import type { AssetCache, EditorSession } from '../../bridge'

const FLOOR_ID = 'f'
const OTHER_FLOOR_ID = 'g'
const IMAGE_BYTES = new Uint8Array([137, 80, 78, 71])
const DECODED_SIZE = { width: 10, height: 10 }
const SHA256_HEX = /^[0-9a-f]{64}$/
const NOT_STORED_NOTICE =
  'This image could not be stored, so it will be lost when you reload the page or open another project. Free some storage space, then load the image again.'

// jsdom's Blob carries no arrayBuffer(), so the picked file reads back its own
// bytes the way a browser's would.
function pickedImage(): File {
  const file = new File([IMAGE_BYTES], 'plan.png', { type: 'image/png' })
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => new Uint8Array(IMAGE_BYTES).buffer,
  })
  return file
}

interface LoadSetup {
  outcome?: (command: unknown) => DispatchOutcome
  put?: AssetCache['put']
  has?: AssetCache['has']
}

interface PlaceCommand {
  params: { floorId: string; underlay: Underlay }
}

// Holds what was put, as the browser's asset store does, so a failed put leaves
// nothing behind.
function assetStore({ put, has }: LoadSetup): AssetCache {
  const stored = new Set<string>()
  return {
    has: has ?? (async (contentHash) => stored.has(contentHash)),
    get: async () => undefined,
    put: async (contentHash, bytes) => {
      await put?.(contentHash, bytes)
      stored.add(contentHash)
    },
  }
}

// Sets up loading the picked image against a project holding the named floor and
// one other (or no floor at all when it is null). Every load shares one session,
// bitmap cache, and asset store, as the loads in one editor do, and each floor
// keeps what each accepted placement put on it.
function imageLoader(activeFloorId: string | null, setup: LoadSetup = {}) {
  const floorIds = activeFloorId === null ? [] : [activeFloorId, OTHER_FLOOR_ID]
  const floors = floorIds.map((id) => ({ id, underlays: [] as Underlay[] }))
  const answer = setup.outcome ?? (() => SETTLED_OUTCOME)
  const dispatch = vi.fn((command: unknown) => {
    const outcome = answer(command)
    const { floorId, underlay } = (command as PlaceCommand).params
    if (outcome === SETTLED_OUTCOME)
      floors.find((floor) => floor.id === floorId)?.underlays.push(underlay)
    return outcome
  })
  const notify = vi.fn()
  const session = { dispatch, getProject: () => ({ floors }) } as unknown as EditorSession
  const assets = assetStore(setup)
  const cache = new Map<string, ImageBitmap>()
  const load = (floorId = activeFloorId) =>
    loadImageFile(pickedImage(), { session, cache, assets, activeFloorId: floorId, notify })

  return { load, dispatch, notify, underlays: floors[0]?.underlays ?? [], cache }
}

// Loads one picked image and hands back the two effects a user can observe: what
// was dispatched and what they were told.
async function loadPickedImage(activeFloorId: string | null, setup: LoadSetup = {}) {
  const loader = imageLoader(activeFloorId, setup)
  await loader.load()
  return loader
}

function fullStorageError(): DOMException {
  return new DOMException('The storage is full.', 'QuotaExceededError')
}

// Stands in for the browser's raster decoder, which jsdom does not provide.
function stubDecoder(decode: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('createImageBitmap', decode)
}

// A put that finds the storage full once and works from then on.
function putThatFailsOnce() {
  return vi.fn().mockRejectedValueOnce(fullStorageError()).mockResolvedValue(undefined)
}

// A store whose question about an asset gets no answer.
function hasThatCannotTell() {
  return vi.fn().mockRejectedValue(new Error('the store did not answer'))
}

function refusedPlacement(): DispatchOutcome {
  return rejectedOutcome({
    rule: 'floor/missing',
    message: `Floor ${FLOOR_ID} does not exist`,
    detail: null,
  })
}

describe('loadImageFile', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('tells the user there is no floor to place the underlay on when the project has none', async () => {
    const { dispatch, notify } = await loadPickedImage(null)

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/floor/i))
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('tells the user the image could not be loaded when decoding the picked file fails', async () => {
    stubDecoder(vi.fn().mockRejectedValue(new Error('bad image')))

    const { dispatch, notify } = await loadPickedImage(FLOOR_ID)

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/image/i))
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('places the decoded underlay under its content hash and says nothing to the user', async () => {
    stubDecoder(vi.fn().mockResolvedValue(DECODED_SIZE))

    const { dispatch, notify } = await loadPickedImage(FLOOR_ID)

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]![0] as {
      params: { underlay: { source: { image: AssetReference } } }
    }
    expect(command.params.underlay.source.image.contentHash).toMatch(SHA256_HEX)
    expect(notify).not.toHaveBeenCalled()
  })

  it('tells the user the sentence of the rule that refused the placement', async () => {
    stubDecoder(vi.fn().mockResolvedValue(DECODED_SIZE))
    const { notify } = await loadPickedImage(FLOOR_ID, { outcome: refusedPlacement })

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(`Floor ${FLOOR_ID} does not exist`)
  })
})

// A decoder that works and a silent error log, for the loads whose storage fails.
function stubForStorageFailures() {
  beforeEach(() => {
    stubDecoder(vi.fn().mockResolvedValue(DECODED_SIZE))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
}

describe('loadImageFile when the image cannot be stored', () => {
  stubForStorageFailures()

  it('places the underlay and tells the user once when it will be lost', async () => {
    const error = fullStorageError()
    const put = vi.fn().mockRejectedValue(error)

    const { dispatch, notify } = await loadPickedImage(FLOOR_ID, { put })

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls).toEqual([[NOT_STORED_NOTICE]])
    expect(console.error).toHaveBeenCalledWith(expect.any(String), error)
  })

  it('stores the bytes with no further notice when the same image is loaded again', async () => {
    const put = putThatFailsOnce()
    const { load, dispatch, notify } = imageLoader(FLOOR_ID, { put })

    await load()
    await load()

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledTimes(2)
    expect(put).toHaveBeenLastCalledWith(expect.stringMatching(SHA256_HEX), IMAGE_BYTES)
    expect(notify.mock.calls).toEqual([[NOT_STORED_NOTICE]])
  })

  it('says nothing about an image that is already stored when the storage is full', async () => {
    const put = vi.fn().mockRejectedValue(fullStorageError())

    const { dispatch, notify } = await loadPickedImage(FLOOR_ID, { has: async () => true, put })

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(notify).not.toHaveBeenCalled()
  })

  it('shows only the refusal when the placement is refused as well', async () => {
    const put = vi.fn().mockRejectedValue(fullStorageError())

    const { notify } = await loadPickedImage(FLOOR_ID, { put, outcome: refusedPlacement })

    expect(notify.mock.calls).toEqual([[`Floor ${FLOOR_ID} does not exist`]])
  })
})

describe('loadImageFile when an image on the floor is loaded again', () => {
  stubForStorageFailures()

  it('tells the user again, and places no second copy, when the bytes still cannot be stored', async () => {
    const put = vi.fn().mockRejectedValue(fullStorageError())
    const { load, dispatch, notify } = imageLoader(FLOOR_ID, { put })

    await load()
    await load()

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls).toEqual([[NOT_STORED_NOTICE], [NOT_STORED_NOTICE]])
  })

  it('places no second copy when the store can neither tell nor keep the image', async () => {
    const put = vi.fn().mockRejectedValue(fullStorageError())
    const { load, dispatch, notify } = imageLoader(FLOOR_ID, { has: hasThatCannotTell(), put })

    await load()
    await load()

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls).toEqual([[NOT_STORED_NOTICE], [NOT_STORED_NOTICE]])
  })

  it('writes over an image the store already has, so that a damaged copy is repaired', async () => {
    const put = vi.fn().mockResolvedValue(undefined)

    const { dispatch, notify } = await loadPickedImage(FLOOR_ID, { has: async () => true, put })

    expect(put.mock.calls).toEqual([[expect.stringMatching(SHA256_HEX), IMAGE_BYTES]])
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(notify).not.toHaveBeenCalled()
  })

  it('places a second copy of an image that is already stored', async () => {
    const { load, dispatch, notify } = imageLoader(FLOOR_ID)

    await load()
    await load()

    expect(dispatch).toHaveBeenCalledTimes(2)
    expect(notify).not.toHaveBeenCalled()
  })

  it('places it again when the editor no longer holds its bitmap, so that it is drawn', async () => {
    const { load, dispatch, cache } = imageLoader(FLOOR_ID, { put: putThatFailsOnce() })

    await load()
    cache.clear()
    await load()

    expect(dispatch).toHaveBeenCalledTimes(2)
  })

  it('places it again when the floor no longer holds the first copy', async () => {
    const { load, dispatch, underlays } = imageLoader(FLOOR_ID, { put: putThatFailsOnce() })

    await load()
    const image: AssetReference = { scope: 'project', contentHash: 'another-image' }
    underlays[0] = { ...underlays[0]!, source: { kind: 'raster', image } }
    await load()

    expect(dispatch).toHaveBeenCalledTimes(2)
  })

  it('places it on another floor that does not hold the first copy', async () => {
    const { load, dispatch } = imageLoader(FLOOR_ID, { put: putThatFailsOnce() })

    await load()
    await load(OTHER_FLOOR_ID)

    expect(dispatch).toHaveBeenCalledTimes(2)
    expect(dispatch.mock.lastCall![0]).toMatchObject({ params: { floorId: OTHER_FLOOR_ID } })
  })

  it('shows no notice when the store cannot tell whether it holds the image', async () => {
    const { load, dispatch, notify } = imageLoader(FLOOR_ID, { has: hasThatCannotTell() })

    await load()
    await load()

    expect(dispatch).toHaveBeenCalledTimes(2)
    expect(notify).not.toHaveBeenCalled()
  })
})
