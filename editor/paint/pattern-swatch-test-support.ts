import { vi } from 'vitest'

/** Stands in for the 2D context that jsdom lacks, and records what a pattern swatch paints. */

const BYTES_PER_PIXEL = 4

export interface SwatchPaint {
  canvas: HTMLCanvasElement
  pixels: Uint8ClampedArray
}

interface SwatchImage {
  width: number
  height: number
  data: Uint8ClampedArray
}

function createImageData(width: number, height: number): SwatchImage {
  return { width, height, data: new Uint8ClampedArray(width * height * BYTES_PER_PIXEL) }
}

function recordingContext(canvas: HTMLCanvasElement, paints: SwatchPaint[]) {
  return {
    createImageData,
    putImageData(image: SwatchImage, left: number, top: number): void {
      if (left !== 0 || top !== 0) throw new Error('a swatch is painted from the top left corner')
      if (image.width !== canvas.width || image.height !== canvas.height) {
        throw new Error('a swatch image has the size of its canvas')
      }
      paints.push({ canvas, pixels: image.data.slice() })
    },
  }
}

/** The list that every later paint of a canvas joins. `vi.restoreAllMocks` ends the recording. */
export function recordSwatchPaints(): SwatchPaint[] {
  const paints: SwatchPaint[] = []
  // getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    contextId: string,
  ) {
    return (contextId === '2d' ? recordingContext(this, paints) : null) as never
  })
  return paints
}
