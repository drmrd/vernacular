import { describe, it, expect } from 'vitest'
import { PORCH_PART_ROLES } from './porch-part-roles'

describe('PORCH_PART_ROLES', () => {
  it('has an entry for the deck and one for the steps, and no other', () => {
    expect(Object.keys(PORCH_PART_ROLES).sort()).toEqual(['deck', 'steps'])
  })

  it('asks for the decking role for the deck and for the steps', () => {
    expect(PORCH_PART_ROLES.deck).toBe('decking')
    expect(PORCH_PART_ROLES.steps).toBe('decking')
  })
})
