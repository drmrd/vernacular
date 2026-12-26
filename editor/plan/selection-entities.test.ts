import { describe, expect, it } from 'vitest'
import { transformableEntityIds } from './selection-entities'

describe('transformableEntityIds', () => {
  it('strips the wall and dimension node prefixes and drops openings, rooms, and underlays', () => {
    expect(
      transformableEntityIds(['wall:w1', 'dimension:d1', 'opening:o1', 'room:r1', 'underlay:u1']),
    ).toEqual(['w1', 'd1'])
  })

  it('returns an empty array for an opening-only selection, since an opening rides its host wall and cannot be moved or rotated on its own', () => {
    expect(transformableEntityIds(['opening:o1'])).toEqual([])
  })

  it('returns an empty array for an empty selection', () => {
    expect(transformableEntityIds([])).toEqual([])
  })
})
