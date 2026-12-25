import { describe, expect, it } from 'vitest'

import { PORCH_MATERIAL_ROLES } from './porch-material-roles'

describe('PORCH_MATERIAL_ROLES', () => {
  it('has an entry for wood and one for masonry, and no other', () => {
    expect(Object.keys(PORCH_MATERIAL_ROLES).sort()).toEqual(['masonry', 'wood'])
  })

  it('asks for the decking role for wood and the masonry role for masonry', () => {
    expect(PORCH_MATERIAL_ROLES.wood).toBe('decking')
    expect(PORCH_MATERIAL_ROLES.masonry).toBe('masonry')
  })
})
