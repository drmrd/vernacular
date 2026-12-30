import { describe, expect, it } from 'vitest'

import { builtinFloorPatterns, getEntry, surfaceKey, treatmentForPattern } from '../core'
import { resolveHarnessPaint } from './harness-paint'

const floorKey = surfaceKey({ kind: 'floor', floorId: 'demo' })

function floorPattern(patternId: string) {
  const pattern = getEntry(builtinFloorPatterns, patternId)
  if (pattern === undefined) throw new Error(`missing builtin floor pattern ${patternId}`)
  return pattern
}

describe('resolveHarnessPaint for a floor pattern', () => {
  it.each(['wood-strip', 'plank'])(
    'finishes the harness floor in the built-in floor pattern %s, as the picker would',
    (patternId) => {
      expect(resolveHarnessPaint(`floor-pattern:${patternId}`)).toEqual({
        [floorKey]: treatmentForPattern(floorPattern(patternId)),
      })
    },
  )

  it.each([
    ['no pattern id', 'floor-pattern:'],
    ['an unknown pattern id', 'floor-pattern:nonsense'],
    ['a roofing pattern', 'floor-pattern:slate'],
    ['a pattern id under another prefix of the same length', 'floor:pattern:plank'],
    ['a pattern id with no prefix', 'plank'],
  ])('gives no paint for %s', (_case, paintParam) => {
    expect(resolveHarnessPaint(paintParam)).toBeUndefined()
  })
})
