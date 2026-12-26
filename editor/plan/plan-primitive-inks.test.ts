import { describe, it, expect } from 'vitest'
import { PLAN_INKS, PLAN_LAYERS } from '../../core'
import { PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_PALETTE, type PlanPalette } from './plan-palette'
import {
  HIDDEN_LINE_DASH_PX,
  PLAN_INK_PALETTE_FIELD,
  PLAN_LAYER_INK_ROLE,
  planInkColor,
} from './plan-primitive-inks'

const markerPalette = Object.fromEntries(
  Object.keys(DEFAULT_PLAN_PALETTE).map((field) => [field, `marker:${field}`]),
) as unknown as PlanPalette

describe('planInkColor', () => {
  it.each(PLAN_INKS)('resolves the %s ink to a color of the given palette', (ink) => {
    const color = planInkColor(ink, markerPalette)

    expect(Object.values(markerPalette)).toContain(color)
    expect(color).toBe(markerPalette[PLAN_INK_PALETTE_FIELD[ink]])
  })

  it('draws outlines and hidden lines in the wall color', () => {
    expect(planInkColor('outline', markerPalette)).toBe(markerPalette.wall)
    expect(planInkColor('hiddenLine', markerPalette)).toBe(markerPalette.wall)
  })

  it('fills cut shapes with the poche color', () => {
    expect(planInkColor('cutFill', markerPalette)).toBe(markerPalette.poche)
  })

  it('draws light hidden lines in the light line color', () => {
    expect(planInkColor('lightHiddenLine', markerPalette)).toBe(markerPalette.lightLine)
  })

  it('fills a surface in the surface fill color', () => {
    expect(PLAN_INK_PALETTE_FIELD.surfaceFill).toBe('surfaceFill')
    expect(planInkColor('surfaceFill', markerPalette)).toBe(markerPalette.surfaceFill)
  })
})

describe('PLAN_LAYER_INK_ROLE', () => {
  it('gives every layer a role that has a line weight', () => {
    for (const layer of PLAN_LAYERS) {
      expect(PLAN_INK_WIDTH[PLAN_LAYER_INK_ROLE[layer]]).toBeGreaterThan(0)
    }
  })

  it('weighs the layers below the rooms, at the walls, around them, and above by role', () => {
    expect(PLAN_LAYER_INK_ROLE).toEqual({
      belowRooms: 'annotation',
      belowWalls: 'fixture',
      atWalls: 'cut',
      aboveWalls: 'annotation',
      annotation: 'annotation',
    })
  })
})

describe('HIDDEN_LINE_DASH_PX', () => {
  it('dashes six pixels on and four pixels off', () => {
    expect(HIDDEN_LINE_DASH_PX).toEqual([6, 4])
  })
})
