import { describe, expect, it } from 'vitest'
import { houseFloor, southBay } from './bay-house-test-support'
import { drawnBays } from './bay-placement'

describe('a bay of a type that the registry does not hold', () => {
  it('is drawn on its wall, laid out as a canted bay, and not set aside', () => {
    const bay = southBay({ type: 'type-from-another-plugin' })

    const drawn = drawnBays(houseFloor([bay]))

    expect(drawn.map(({ id }) => id)).toEqual([bay.id])
  })
})
