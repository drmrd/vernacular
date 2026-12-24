import { describe, expect, it } from 'vitest'
import { createFloor } from './factories'
import { requireStoriesStillFit } from './floor-rules'
import type { Floor } from './types'

/** Two floors whose lower ceiling of 2438.4 reaches to the floor of the upper one. */
function pairAt(ground: number, upper: number): Floor[] {
  return [
    createFloor('ground', { id: 'ground', elevation: ground, defaultCeilingHeight: 2438.4 }),
    createFloor('upper', { id: 'upper', elevation: upper, defaultCeilingHeight: 2438.4 }),
  ]
}

describe('two floors that already break the story fit, moved together', () => {
  const before = pairAt(101.6, 2540)

  it('are not refused when both go up by the same height', () => {
    expect(() => requireStoriesStillFit(before, pairAt(177.8, 2616.2))).not.toThrow()
  })

  it('are refused when the upper one goes a hundredth of a millimeter less far', () => {
    expect(() => requireStoriesStillFit(before, pairAt(177.8, 2616.19))).toThrow(
      'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.',
    )
  })
})
