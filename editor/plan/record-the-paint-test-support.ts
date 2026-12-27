import { vi } from 'vitest'
import { recordingContext } from './draw-plan-test-fixtures'

/** Gives every canvas a context that records what the plan paints, which jsdom does not have. */
export function recordThePaint() {
  const recorder = recordingContext()
  // getContext's overloads need the cast.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  return recorder
}
