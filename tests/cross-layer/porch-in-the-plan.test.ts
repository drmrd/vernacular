import { describe, expect, it } from 'vitest'

import {
  BUILTIN_ELEMENT_KINDS,
  deriveSceneGraph,
  elementPlanPrimitives,
  type PlacedPlanPrimitive,
  type PorchSceneNode,
} from '../../core'
import { SvgPlanExporter } from '../../core/export/svg/svg-plan-exporter'
import { SVG_PLAN_PALETTE } from '../../core/export/svg/svg-plan-palette'
import { drawPlan } from '../../editor/plan/draw-plan'
import { recordingContext } from '../../editor/plan/draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from '../../editor/plan/plan-palette'
import { buildDrawOptions } from '../../editor/plan/plan-scene'
import { emptyScene } from '../../editor/plan/plan-scene-test-support'
import { houseWithPorch } from './porch-in-the-scene-test-support'
import { GROUND_ID, UPPER_ID } from './roof-and-chimney-in-the-scene-test-support'

const PALETTE = DEFAULT_PLAN_PALETTE
const SHOWN = { showGrid: false, showDimensions: true, showRoofLines: true }
const ROOF_LINES_OFF = { ...SHOWN, showRoofLines: false }

const project = houseWithPorch()
const graph = deriveSceneGraph(project)
const [porch] = graph.elements.porch as PorchSceneNode[]

function primitivesOn(floorId: string): readonly PlacedPlanPrimitive[] {
  return elementPlanPrimitives(graph, BUILTIN_ELEMENT_KINDS, { floorId })
}

function drawn(floorId: string, overlay = SHOWN) {
  const scene = { ...emptyScene(), elementPrimitives: primitivesOn(floorId) }
  const recorder = recordingContext()
  drawPlan(recorder.ctx, { ...buildDrawOptions(scene, PALETTE, overlay), rulers: false })
  return recorder
}

function unfilledPolygonStrokeCount(recorder: ReturnType<typeof recordingContext>): number {
  return recorder.ops.filter(
    (op, index) => op === 'closePath' && recorder.ops[index + 1] === 'stroke',
  ).length
}

function dashedStrokeCount(recorder: ReturnType<typeof recordingContext>): number {
  return recorder.strokeDashes.filter((dash) => dash.length > 0).length
}

const onHostFloor = primitivesOn(GROUND_ID)
const roofLines = onHostFloor.filter(({ primitive }) => primitive.layer === 'aboveWalls')
const decks = onHostFloor.filter(({ primitive }) => primitive.style.fill === 'surfaceFill')
const columns = onHostFloor.filter(({ primitive }) => primitive.style.fill === 'cutFill')
const onFloorAbove = primitivesOn(UPPER_ID)
const roofPieces = onFloorAbove.filter(({ primitive }) => primitive.shape === 'polygon')
const roofFills = onFloorAbove.filter(({ primitive }) => primitive.style.fill === 'surfaceFill')
const roofOutlines = onFloorAbove.filter(({ primitive }) => primitive.style.stroke === 'outline')
const raisedPierCount = porch!.piers.filter((pier) => pier.top > porch!.levels.deckTop).length
const treadCount = porch!.flights.reduce((count, flight) => count + flight.treads.length, 0)
const unfilledPolygonCount = treadCount + raisedPierCount
const treads = onHostFloor.filter(
  ({ primitive }) =>
    primitive.shape === 'polygon' &&
    primitive.layer === 'belowWalls' &&
    primitive.style.fill === undefined,
)

describe('the porch fixture of the plan pins', () => {
  it('has a deck, columns, and treads on the ground floor only, and its roof in the floor-above style on the floor above', () => {
    expect(decks).toHaveLength(1)
    expect(columns.length).toBeGreaterThan(0)
    expect(treads.length).toBeGreaterThan(0)
    expect(roofLines.length).toBeGreaterThan(0)
    expect(onFloorAbove.length).toBeGreaterThan(0)
    expect(onFloorAbove.every(({ primitive }) => primitive.layer === 'aboveWalls')).toBe(true)
    expect(roofFills).toHaveLength(roofPieces.length)
    expect(roofOutlines.length).toBeGreaterThan(0)
    expect(roofFills.length + roofOutlines.length).toBe(onFloorAbove.length)
  })
})

describe('a porch in the plan canvas, on its host floor', () => {
  const recorder = drawn(GROUND_ID)

  it('strokes every primitive of the porch once', () => {
    expect(recorder.strokes).toHaveLength(onHostFloor.length)
  })

  it('fills the deck with the surface fill and each column with the poche', () => {
    expect(recorder.fills).toEqual([PALETTE.surfaceFill, ...columns.map(() => PALETTE.poche)])
  })

  it('strokes the treads and the raised piers as polygons without a fill', () => {
    expect(unfilledPolygonStrokeCount(recorder)).toBe(unfilledPolygonCount)
  })

  it('dashes the roof lines and no other primitive', () => {
    expect(dashedStrokeCount(recorder)).toBe(roofLines.length)
  })

  it('inks each eave with the wall color and each ridge and hip with the light line color', () => {
    const roofStrokes = recorder.strokes.filter((_, index) => recorder.strokeDashes[index]!.length)

    expect(roofStrokes.map((stroke) => stroke.style)).toEqual(
      roofLines.map(({ primitive }) =>
        primitive.style.stroke === 'hiddenLine' ? PALETTE.wall : PALETTE.lightLine,
      ),
    )
  })
})

describe('a porch in the plan canvas, on the floor above', () => {
  const recorder = drawn(UPPER_ID)

  it('draws only its roof, in the floor-above style: filled planes and solid outlines', () => {
    expect(recorder.fills).toEqual(roofFills.map(() => PALETTE.surfaceFill))
    expect(dashedStrokeCount(recorder)).toBe(0)
    expect(recorder.strokes.map(({ style }) => style)).toEqual(roofOutlines.map(() => PALETTE.wall))
  })
})

describe('a porch in the plan canvas with the roof lines off', () => {
  const recorder = drawn(GROUND_ID, ROOF_LINES_OFF)

  it('draws no roof line', () => {
    expect(dashedStrokeCount(recorder)).toBe(0)
    expect(recorder.strokes).toHaveLength(onHostFloor.length - roofLines.length)
  })

  it('still fills the deck and the columns', () => {
    expect(recorder.fills).toEqual([PALETTE.surfaceFill, ...columns.map(() => PALETTE.poche)])
  })
})

describe('a porch in the SVG export of its host floor', () => {
  const svg = new SvgPlanExporter().export(project, { floorIds: [GROUND_ID] }).content
  const svgDocument = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const porchShapes = [...svgDocument.querySelectorAll(`[data-node-id="${porch!.id}"]`)]

  it('holds the deck with the surface fill color of its palette', () => {
    const filled = porchShapes.filter(
      (shape) => shape.getAttribute('fill') === SVG_PLAN_PALETTE.surfaceFill,
    )

    expect(filled).toHaveLength(decks.length)
    expect(filled[0]?.tagName).toBe('polygon')
  })

  it('holds a filled polygon for each column', () => {
    const filled = porchShapes.filter(
      (shape) => shape.getAttribute('fill') === SVG_PLAN_PALETTE.cutFill,
    )

    expect(filled).toHaveLength(columns.length)
  })

  it('holds every roof line as a dashed polyline', () => {
    const dashed = porchShapes.filter((shape) => shape.hasAttribute('stroke-dasharray'))

    expect(dashed).toHaveLength(roofLines.length)
    expect(dashed.every((shape) => shape.tagName === 'polyline')).toBe(true)
  })

  it('holds the treads and the raised piers as polygons without a fill', () => {
    const unfilledPolygons = porchShapes.filter(
      (shape) => shape.tagName === 'polygon' && shape.getAttribute('fill') === 'none',
    )

    expect(unfilledPolygons).toHaveLength(unfilledPolygonCount)
  })
})
