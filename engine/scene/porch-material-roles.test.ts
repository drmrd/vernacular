import { describe, expect, it } from 'vitest'

import { PORCH_BASE_ROLES, PORCH_MATERIAL_ROLES } from './porch-material-roles'

describe('PORCH_MATERIAL_ROLES', () => {
  it('has an entry for wood, masonry, and stone, and no other', () => {
    expect(Object.keys(PORCH_MATERIAL_ROLES).sort()).toEqual(['masonry', 'stone', 'wood'])
  })

  it('asks for the decking role for wood and the masonry role for masonry', () => {
    expect(PORCH_MATERIAL_ROLES.wood).toBe('decking')
    expect(PORCH_MATERIAL_ROLES.masonry).toBe('masonry')
  })

  it('asks for the stone role for stone', () => {
    expect(PORCH_MATERIAL_ROLES.stone).toBe('stone')
  })
})

describe('PORCH_BASE_ROLES', () => {
  it('has an entry for wood, masonry, and stone, and no other', () => {
    expect(Object.keys(PORCH_BASE_ROLES).sort()).toEqual(['masonry', 'stone', 'wood'])
  })

  it('asks for the trim role for a wood base and the masonry role for a masonry base', () => {
    expect(PORCH_BASE_ROLES.wood).toBe('trim')
    expect(PORCH_BASE_ROLES.masonry).toBe('masonry')
  })

  it('asks for the stone role for a stone base', () => {
    expect(PORCH_BASE_ROLES.stone).toBe('stone')
  })
})
