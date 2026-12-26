import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { hip, joinedSidesOfEach } from './ends-joining-another-roof-test-support'

const main = (): Roof => hip('main', [0, 0, 12000, 8000])

/** A wing 6 m wide across the main roof, which ends in the far slope at the given distance. */
const wingTo = (north: number): Roof => hip('wing', [3000, -4000, 9000, north])

describe('a wing whose end lies in the far slope of the main roof', () => {
  it.each<[string, number]>([
    ['a sliver of its gable would show', 5010],
    ['its gable would show along a quarter of the end', 5750],
  ])('has a free end when %s', (_case, north) => {
    expect(joinedSidesOfEach([main(), wingTo(north)])).toEqual([
      ['main', []],
      ['wing', []],
    ])
  })

  it('has a joined end when its gable would show along more than a quarter of the end', () => {
    expect(joinedSidesOfEach([main(), wingTo(5800)])).toEqual([
      ['main', []],
      ['wing', ['north']],
    ])
  })
})
