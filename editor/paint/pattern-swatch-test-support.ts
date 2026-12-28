import { vi } from 'vitest'
import { rasterPatternSwatch, type Color, type SurfacePattern } from '../../core'

/** Stands in for the 2D context that jsdom lacks, and records what a pattern swatch paints. */

const BYTES_PER_PIXEL = 4
const SWATCH_SIZE = { width: 192, height: 128 }

export interface SwatchPaint {
  canvas: HTMLCanvasElement
  pixels: Uint8ClampedArray
}

interface SwatchImage {
  width: number
  height: number
  data: Uint8ClampedArray
}

export function createImageData(width: number, height: number): SwatchImage {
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

export function swatchPixelsIn(entry: SurfacePattern, colors: readonly Color[]): Uint8ClampedArray {
  return rasterPatternSwatch(entry.motif, colors, SWATCH_SIZE).pixels
}

/**
 * How many bytes of the swatch in the label of a pattern choice, as painted last, differ from the
 * expected pixels. A count, since a failed comparison of the arrays takes minutes.
 */
export function differingSwatchBytes(
  paints: SwatchPaint[],
  radio: HTMLInputElement,
  expected: Uint8ClampedArray,
): number {
  const canvas = radio.labels?.[0]?.querySelector('canvas')
  const shown = paints.filter((paint) => paint.canvas === canvas).at(-1)?.pixels
  return expected.filter((byte, index) => byte !== shown?.[index]).length
}
