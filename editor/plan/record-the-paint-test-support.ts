import { vi } from 'vitest'
import { createImageData } from '../paint/pattern-swatch-test-support'
import { recordingContext } from './draw-plan-test-fixtures'

/**
 * What the texture swatches of the inspector paint with. They take the recording context of the
 * plan too, and put an image on it that no test of the plan reads.
 */
const SWATCH_CALLS = {
  createImageData,
  putImageData: (): void => {},
}

/** Gives every canvas a context that records what the plan paints, which jsdom does not have. */
export function recordThePaint() {
  const recorder = recordingContext()
  Object.assign(recorder.ctx, SWATCH_CALLS)
  // getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  return recorder
}
