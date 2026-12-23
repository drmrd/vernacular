import { describe, expect, it } from 'vitest'
import {
  BAY_KIND_ID,
  CHIMNEY_KIND_ID,
  DIMENSION_KIND_ID,
  FURNITURE_KIND_ID,
  OPENING_KIND_ID,
  PORCH_KIND_ID,
  ROOF_KIND_ID,
  ROOM_KIND_ID,
  STAIR_KIND_ID,
  WALL_KIND_ID,
} from '../../core'
import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { BUILTIN_TOOLS } from './builtin-tools'

describe('BUILTIN_TOOLS', () => {
  it('lists select, the kind tools in editor order, then calibrate', () => {
    expect(BUILTIN_TOOLS.tools.map((tool) => tool.id)).toEqual([
      'select',
      'draw-wall',
      'place-opening',
      'dimension',
      'place-furniture',
      'place-stair',
      'place-chimney',
      'draw-roof',
      'draw-porch',
      'place-porch-steps',
      'add-porch-arm',
      'place-bay',
      'calibrate',
    ])
  })

  it.each([
    { id: 'select', label: 'Select', cursor: 'grab', section: 'select', order: 0 },
    { id: 'draw-wall', label: 'Wall', cursor: 'crosshair', section: 'draw', order: 0 },
    { id: 'place-opening', label: 'Opening', cursor: 'crosshair', section: 'draw', order: 1 },
    { id: 'dimension', label: 'Dimension', cursor: 'crosshair', section: 'annotate', order: 0 },
    { id: 'place-furniture', label: 'Furniture', cursor: 'default' },
    { id: 'place-stair', label: 'Stairs', cursor: 'crosshair', section: 'period', order: 2 },
    { id: 'place-chimney', label: 'Chimney', cursor: 'crosshair', section: 'period', order: 1 },
    { id: 'draw-roof', label: 'Roof', cursor: 'crosshair', section: 'draw', order: 2 },
    { id: 'draw-porch', label: 'Porch', cursor: 'crosshair', section: 'draw', order: 3 },
    { id: 'place-bay', label: 'Bay window', cursor: 'crosshair', section: 'period', order: 3 },
    { id: 'calibrate', label: 'Calibrate', cursor: 'crosshair' },
  ])('describes $id with its label, cursor, and chip placement', (expected) => {
    const tool = BUILTIN_TOOLS.tool(expected.id)

    expect(tool?.label).toBe(expected.label)
    expect(tool?.cursor).toBe(expected.cursor)
    expect(tool?.chip?.section).toBe(expected.section)
    expect(tool?.chip?.order).toBe(expected.order)
  })

  it.each([
    [WALL_KIND_ID, 'draw-wall'],
    [OPENING_KIND_ID, 'place-opening'],
    [DIMENSION_KIND_ID, 'dimension'],
    [FURNITURE_KIND_ID, 'place-furniture'],
    [STAIR_KIND_ID, 'place-stair'],
    [ROOF_KIND_ID, 'draw-roof'],
    [PORCH_KIND_ID, 'draw-porch'],
    [CHIMNEY_KIND_ID, 'place-chimney'],
    [BAY_KIND_ID, 'place-bay'],
  ])('takes the tool of the %s editor from that editor', (kind, toolId) => {
    const tool = BUILTIN_ELEMENT_EDITORS.editor(kind)?.tool

    expect(tool).toBeDefined()
    expect(tool).toBe(BUILTIN_TOOLS.tool(toolId))
  })

  it('takes the placement tool of the porch editor from that editor, right after its tool', () => {
    const [placement] = BUILTIN_ELEMENT_EDITORS.editor(PORCH_KIND_ID)?.secondaryTools ?? []

    expect(placement).toBeDefined()
    expect(placement).toBe(BUILTIN_TOOLS.tool('place-porch-steps'))
  })

  it('gives the placement tool a label and no chip, so the tools panel shows nothing for it', () => {
    const tool = BUILTIN_TOOLS.tool('place-porch-steps')

    expect(tool?.label).toBe('Add steps')
    expect(tool?.chip).toBeUndefined()
  })

  it('takes the arm tool of the porch editor from that editor, right after the placement tool', () => {
    const [, arm] = BUILTIN_ELEMENT_EDITORS.editor(PORCH_KIND_ID)?.secondaryTools ?? []

    expect(arm).toBeDefined()
    expect(arm).toBe(BUILTIN_TOOLS.tool('add-porch-arm'))
  })

  it('gives the arm tool a label and no chip, so the tools panel shows nothing for it', () => {
    const tool = BUILTIN_TOOLS.tool('add-porch-arm')

    expect(tool?.label).toBe('Add arm')
    expect(tool?.chip).toBeUndefined()
  })

  it('gives the room editor no tool', () => {
    expect(BUILTIN_ELEMENT_EDITORS.editor(ROOM_KIND_ID)?.tool).toBeUndefined()
  })
})
