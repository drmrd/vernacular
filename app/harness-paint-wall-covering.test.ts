import { describe, expect, it } from 'vitest'

import { builtinInteriorWallCoverings, getEntry, surfaceKey, treatmentForPattern } from '../core'
import { resolveHarnessPaint } from './harness-paint'

const wallsKey = surfaceKey({ kind: 'story-walls', floorId: 'demo' })

function covering(coveringId: string) {
  const entry = getEntry(builtinInteriorWallCoverings, coveringId)
  if (entry === undefined) throw new Error(`missing builtin wall covering ${coveringId}`)
  return entry
}

describe('resolveHarnessPaint for a wall covering', () => {
  it.each(['beadboard', 'striped-wallpaper'])(
    'finishes the walls of the harness story in the built-in covering %s, as the picker would',
    (coveringId) => {
      expect(resolveHarnessPaint(`wall-covering:${coveringId}`)).toEqual({
        [wallsKey]: treatmentForPattern(covering(coveringId)),
      })
    },
  )

  it.each([
    ['no covering id', 'wall-covering:'],
    ['an unknown covering id', 'wall-covering:nonsense'],
    ['a roofing pattern', 'wall-covering:slate'],
  ])('gives no paint for %s', (_case, paintParam) => {
    expect(resolveHarnessPaint(paintParam)).toBeUndefined()
  })
})
