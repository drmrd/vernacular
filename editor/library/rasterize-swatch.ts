import type { SwatchRasterizer } from './use-swatch-image'

export const SWATCH_EDGE_PIXELS = 128

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('swatch encode failed'))))
  })
}

export const rasterizeSwatch: SwatchRasterizer = async (bytes, mediaType) => {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: mediaType }))
  try {
    const scale = Math.min(1, SWATCH_EDGE_PIXELS / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('swatch canvas has no 2d context')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await canvasBlob(canvas)
  } finally {
    bitmap.close()
  }
}
