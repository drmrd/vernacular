import { describe, expect, it } from 'vitest'
import { createFloor, floorBelowOf } from '../../core'

const basement = createFloor('Basement', { id: 'basement', elevation: -3000 })
const ground = createFloor('Ground', { id: 'ground', elevation: 0 })
const upper = createFloor('Upper', { id: 'upper', elevation: 3000 })

describe('floorBelowOf', () => {
  it('names the floor with the next lower elevation, whatever the array order', () => {
    const floors = [upper, basement, ground]

    expect(floorBelowOf(floors, upper)).toBe('ground')
    expect(floorBelowOf(floors, ground)).toBe('basement')
  })

  it('names nothing for the lowest floor', () => {
    expect(floorBelowOf([upper, basement, ground], basement)).toBeUndefined()
  })

  it('names the first in the list when two floors below share an elevation', () => {
    const annex = createFloor('Annex', { id: 'annex', elevation: 0 })

    expect(floorBelowOf([upper, annex, ground], upper)).toBe('annex')
  })
})
