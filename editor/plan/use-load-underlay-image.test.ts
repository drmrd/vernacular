import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { loadImageFile } from './use-load-underlay-image'
import type { AssetReference, DispatchOutcome } from '../../core'
import { rejectedOutcome, SETTLED_OUTCOME } from './rejected-outcome-test-support'
import type { AssetCache, EditorSession } from '../../bridge'

const FLOOR_ID = 'f'
const IMAGE_BYTES = new Uint8Array([137, 80, 78, 71])
const DECODED_SIZE = { width: 10, height: 10 }
const SHA256_HEX = /^[0-9a-f]{64}$/
const NOT_STORED_NOTICE =
  'This image could not be stored, so it will be missing after a reload. Free some storage space, then load the image again.'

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
}

// Sets up loading the picked image against a project holding the named floor (or
// no floor at all when it is null). Every load shares one session, bitmap cache,
// and asset store, as the loads in one editor do.
function imageLoader(activeFloorId: string | null, setup: LoadSetup = {}) {
  const dispatch = vi.fn<(command: unknown) => DispatchOutcome>(
    setup.outcome ?? (() => SETTLED_OUTCOME),
  )
  const notify = vi.fn()
  const floors = activeFloorId === null ? [] : [{ id: activeFloorId }]
  const session = { dispatch, getProject: () => ({ floors }) } as unknown as EditorSession
  const put = setup.put ?? vi.fn().mockResolvedValue(undefined)
  const assets = { put } as unknown as AssetCache
  const cache = new Map<string, ImageBitmap>()
  const load = () => loadImageFile(pickedImage(), { session, cache, assets, activeFloorId, notify })

  return { load, dispatch, notify }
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

describe('loadImageFile when the image cannot be stored', () => {
  beforeEach(() => {
    stubDecoder(vi.fn().mockResolvedValue(DECODED_SIZE))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('places the underlay and tells the user once that it will be missing after a reload', async () => {
    const error = fullStorageError()
    const put = vi.fn().mockRejectedValue(error)

    const { dispatch, notify } = await loadPickedImage(FLOOR_ID, { put })

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls).toEqual([[NOT_STORED_NOTICE]])
    expect(console.error).toHaveBeenCalledWith(expect.any(String), error)
  })

  it('stores the bytes with no further notice when the same image is loaded again', async () => {
    const put = vi.fn().mockRejectedValueOnce(fullStorageError()).mockResolvedValue(undefined)
    const { load, notify } = imageLoader(FLOOR_ID, { put })

    await load()
    await load()

    expect(put).toHaveBeenCalledTimes(2)
    expect(put).toHaveBeenLastCalledWith(expect.stringMatching(SHA256_HEX), IMAGE_BYTES)
    expect(notify.mock.calls).toEqual([[NOT_STORED_NOTICE]])
  })

  it('shows only the refusal when the placement is refused as well', async () => {
    const put = vi.fn().mockRejectedValue(fullStorageError())

    const { notify } = await loadPickedImage(FLOOR_ID, { put, outcome: refusedPlacement })

    expect(notify.mock.calls).toEqual([[`Floor ${FLOOR_ID} does not exist`]])
  })
})
