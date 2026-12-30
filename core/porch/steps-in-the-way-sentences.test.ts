import { describe, expect, it } from 'vitest'
import type { HouseSolidKind } from './house-solids'
import { HOUSE_SOLID_NAMES, stepsInTheWaySentence } from './steps-in-the-way-sentences'

describe('the sentences for porch steps that run into the house', () => {
  it('names each kind of solid of the house', () => {
    expect(HOUSE_SOLID_NAMES).toStrictEqual({
      bay: 'a bay window',
      wall: 'a wall of the house',
      chimney: 'a chimney',
    })
  })

  it.each<[HouseSolidKind, string]>([
    ['bay', 'a bay window'],
    ['wall', 'a wall of the house'],
    ['chimney', 'a chimney'],
  ])('says that the edge has no other place for steps that run into a %s', (kind, name) => {
    expect(stepsInTheWaySentence(kind)).toBe(
      `The steps would run into ${name}, and this edge has no other place for them`,
    )
  })
})
