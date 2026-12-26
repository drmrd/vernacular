// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../../color/contrast'
import { PLAN_INKS, PLAN_LAYERS } from '../../elements/plan-primitive'
import { SvgPlanExporter } from './svg-plan-exporter'
import { createSingleRoomProject, soleDerivedRoom } from './svg-plan-exporter-test-fixtures'
import {
  SVG_HIDDEN_LINE_DASH_MM,
  SVG_PLAN_INK_COLOR,
  SVG_PLAN_LAYER_STROKE_WIDTH_MM,
  SVG_PLAN_PALETTE,
} from './svg-plan-palette'

const WALL_INK = '#222222'
const SIX_DIGIT_HEX = /^#[0-9a-f]{6}$/i
const WHITE = '#ffffff'

describe('the palette of the plan SVG export', () => {
  it('gives every plan ink a six-digit hex color', () => {
    for (const ink of PLAN_INKS) {
      expect(SVG_PLAN_INK_COLOR[ink]).toMatch(SIX_DIGIT_HEX)
    }
  })

  it('draws outlines and hidden lines in the wall ink', () => {
    expect(SVG_PLAN_INK_COLOR.outline).toBe(WALL_INK)
    expect(SVG_PLAN_INK_COLOR.hiddenLine).toBe(WALL_INK)
    expect(SVG_PLAN_PALETTE.wall).toBe(WALL_INK)
  })

  it('fills cut shapes in a color that differs from the room fill', () => {
    expect(SVG_PLAN_INK_COLOR.cutFill).toBe('#d9cdb4')
    expect(SVG_PLAN_PALETTE.cutFill).toBe('#d9cdb4')
    expect(SVG_PLAN_PALETTE.cutFill).not.toBe(SVG_PLAN_PALETTE.roomFill)
  })

  it('draws light hidden lines lighter than the wall ink', () => {
    expect(SVG_PLAN_INK_COLOR.lightHiddenLine).toBe(SVG_PLAN_PALETTE.lightLine)
    expect(SVG_PLAN_PALETTE.lightLine).toBe('#888888')
    expect(SVG_PLAN_PALETTE.lightLine).not.toBe(SVG_PLAN_PALETTE.wall)
    expect(contrastRatio(SVG_PLAN_PALETTE.lightLine, WHITE)).toBeLessThan(
      contrastRatio(SVG_PLAN_PALETTE.wall, WHITE),
    )
  })

  it('fills a surface in a color that differs from the room fill and the cut fill', () => {
    expect(SVG_PLAN_INK_COLOR.surfaceFill).toBe('#e4e8ec')
    expect(SVG_PLAN_PALETTE.surfaceFill).toBe('#e4e8ec')
    expect(SVG_PLAN_PALETTE.surfaceFill).not.toBe(SVG_PLAN_PALETTE.roomFill)
    expect(SVG_PLAN_PALETTE.surfaceFill).not.toBe(SVG_PLAN_PALETTE.cutFill)
  })

  it('gives every plan layer a positive stroke width', () => {
    for (const layer of PLAN_LAYERS) {
      expect(SVG_PLAN_LAYER_STROKE_WIDTH_MM[layer]).toBeGreaterThan(0)
    }
  })

  it('weights the layers at walls, above walls, and below walls in that order', () => {
    const widths = SVG_PLAN_LAYER_STROKE_WIDTH_MM
    expect(widths.atWalls).toBe(20)
    expect(widths.aboveWalls).toBeLessThan(widths.atWalls)
    expect(widths.belowWalls).toBeGreaterThan(widths.aboveWalls)
    expect(widths.belowWalls).toBeLessThan(widths.atWalls)
  })

  it('weights the layer below the rooms like the layer above the walls, at 10 millimeters', () => {
    const widths = SVG_PLAN_LAYER_STROKE_WIDTH_MM
    expect(widths.belowRooms).toBe(10)
    expect(widths.aboveWalls).toBe(10)
  })

  it('dashes hidden lines 150 millimeters on and 100 off', () => {
    expect(SVG_HIDDEN_LINE_DASH_MM).toEqual([150, 100])
  })

  it('fills an exported room with the room fill of the palette', () => {
    const project = createSingleRoomProject()
    const room = soleDerivedRoom(project)

    const svg = new SvgPlanExporter().export(project).content
    const document = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const polygon = document.querySelector(`polygon[data-node-id="${room.id}"]`)

    expect(polygon?.getAttribute('fill')).toBe(SVG_PLAN_PALETTE.roomFill)
  })
})
