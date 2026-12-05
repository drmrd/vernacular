import { describe, it, expect, afterEach, vi } from 'vitest'
import { SWATCH_EDGE_PIXELS, rasterizeSwatch } from './rasterize-swatch'

const IMAGE_BYTES = new Uint8Array([137, 80, 78, 71])
const MEDIA_TYPE = 'image/webp'

interface Canvas2dStub {
  drawImage: ReturnType<typeof vi.fn>
}

// Stands in for the browser's raster decoder, which jsdom does not provide.
function stubDecodedImage(width: number, height: number) {
  const bitmap = { width, height, close: vi.fn() }
  const decode = vi.fn().mockResolvedValue(bitmap)
  vi.stubGlobal('createImageBitmap', decode)
  return { bitmap, decode }
}

// Stands in for the canvas, which jsdom leaves unimplemented. Records the size
// the canvas had when it was encoded, and answers with `encoded` (null models
// an encoder that failed). `hasContext` false models a canvas that has no 2D
// context, as after a context loss.
function stubCanvas(encoded: Blob | null, hasContext = true) {
  const context: Canvas2dStub = { drawImage: vi.fn() }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    hasContext ? context : null) as unknown as HTMLCanvasElement['getContext'])
  const encodedSizes: Array<{ width: number; height: number }> = []
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
  ) {
    encodedSizes.push({ width: this.width, height: this.height })
    callback(encoded)
  })
  return { context, encodedSizes }
}

describe('rasterizeSwatch', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('caps the swatch edge at 128 pixels', () => {
    expect(SWATCH_EDGE_PIXELS).toBe(128)
  })

  it('scales a wide image down so its longer edge is the swatch edge', async () => {
    stubDecodedImage(512, 256)
    const { encodedSizes } = stubCanvas(new Blob(['x']))

    await rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)

    expect(encodedSizes).toEqual([{ width: 128, height: 64 }])
  })

  it('never scales an image up', async () => {
    stubDecodedImage(64, 32)
    const { encodedSizes } = stubCanvas(new Blob(['x']))

    await rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)

    expect(encodedSizes).toEqual([{ width: 64, height: 32 }])
  })

  it('keeps every side at least one pixel for an extremely thin image', async () => {
    stubDecodedImage(1000, 2)
    const { encodedSizes } = stubCanvas(new Blob(['x']))

    await rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)

    expect(encodedSizes).toEqual([{ width: 128, height: 1 }])
  })

  it('decodes the bytes labeled with the given media type', async () => {
    const { decode } = stubDecodedImage(10, 10)
    stubCanvas(new Blob(['x']))

    await rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)

    const decoded = decode.mock.calls[0]![0] as Blob
    expect(decoded.type).toBe(MEDIA_TYPE)
  })

  it('draws the decoded image onto the canvas', async () => {
    const { bitmap } = stubDecodedImage(10, 10)
    const { context } = stubCanvas(new Blob(['x']))

    await rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)

    expect(context.drawImage).toHaveBeenCalledTimes(1)
    expect(context.drawImage.mock.calls[0]![0]).toBe(bitmap)
  })

  it('draws the decoded image scaled to fill the whole swatch canvas', async () => {
    const { bitmap } = stubDecodedImage(512, 256)
    const { context } = stubCanvas(new Blob(['x']))

    await rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)

    expect(context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 128, 64)
  })

  it('resolves to the encoded blob and releases the decoded image', async () => {
    const { bitmap } = stubDecodedImage(10, 10)
    const encoded = new Blob(['encoded'], { type: 'image/webp' })
    stubCanvas(encoded)

    const swatch = await rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)

    expect(swatch).toBe(encoded)
    expect(bitmap.close).toHaveBeenCalledTimes(1)
  })

  it('rejects when the canvas cannot encode, and still releases the decoded image', async () => {
    const { bitmap } = stubDecodedImage(10, 10)
    stubCanvas(null)

    await expect(rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)).rejects.toThrow()

    expect(bitmap.close).toHaveBeenCalledTimes(1)
  })

  it('rejects when the canvas has no 2d context, and still releases the decoded image', async () => {
    const { bitmap } = stubDecodedImage(10, 10)
    stubCanvas(new Blob(['x']), false)

    await expect(rasterizeSwatch(IMAGE_BYTES, MEDIA_TYPE)).rejects.toThrow()

    expect(bitmap.close).toHaveBeenCalledTimes(1)
  })
})
