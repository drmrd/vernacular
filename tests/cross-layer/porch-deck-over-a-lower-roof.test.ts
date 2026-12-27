import { describe, expect, it } from 'vitest'

import {
  BUILTIN_ELEMENT_KINDS,
  colorFromHex,
  deriveSceneGraph,
  elementPlanPrimitives,
  solidTreatment,
  surfaceKey,
  withFinishTints,
  type Porch,
  type Project,
} from '../../core'
import { SvgPlanExporter } from '../../core/export/svg/svg-plan-exporter'
import { SVG_PLAN_PALETTE } from '../../core/export/svg/svg-plan-palette'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import { twoStory } from '../../core/roof/joined-roof-samples-test-support'
import { porchMoved, projectOf } from '../../core/scene/overlapping-roof-bodies-test-support'
import { drawPlan } from '../../editor/plan/draw-plan'
import { recordingContext } from '../../editor/plan/draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from '../../editor/plan/plan-palette'
import { buildDrawOptions } from '../../editor/plan/plan-scene'
import { emptyScene } from '../../editor/plan/plan-scene-test-support'
import { onFloor, UPPER_ID } from './roof-and-chimney-in-the-scene-test-support'

// The tint of a porch deck (ADR-0301) and a lower roof under the floor above (ADR-0303), on one plan.

const SHOWN = { showGrid: false, showDimensions: true, showRoofLines: true }
const ROOF_LINES_OFF = { ...SHOWN, showRoofLines: false }
const SAGE_HEX = '#9aa583'
const NORTH_OF_THE_HOUSE_MM = 6500
const PORCH_ID = 'deck-over-the-wing'

/** A porch on the upper floor, over the roof of the wing that stands on the floor below. */
function porchOverTheWing(): Porch {
  const porch = porchMoved(samplePorch(), PORCH_ID, 2000)
  const outline = porch.outline.map((edge) => ({
    ...edge,
    start: { x: edge.start.x, y: edge.start.y + NORTH_OF_THE_HOUSE_MM },
  }))
  return { ...porch, outline }
}

const deck = surfaceKey({ kind: 'porch-floor', porchId: PORCH_ID })
const project: Project = {
  ...onFloor(projectOf(twoStory()), UPPER_ID, (floor) => ({
    ...floor,
    porches: [porchOverTheWing()],
  })),
  paint: { [deck]: solidTreatment(colorFromHex(SAGE_HEX), 'matte') },
}

const placed = withFinishTints(
  elementPlanPrimitives(deriveSceneGraph(project), BUILTIN_ELEMENT_KINDS, { floorId: UPPER_ID }),
  project.paint,
)
const lowerRoofPieces = placed.filter(
  ({ nodeId, primitive }) => nodeId.startsWith('roof:') && primitive.shape === 'polygon',
)
const columns = placed.filter(({ primitive }) => primitive.style.fill === 'cutFill')

function fillsDrawn(overlay: typeof SHOWN): string[] {
  const recorder = recordingContext()
  const scene = { ...emptyScene(), elementPrimitives: placed }
  drawPlan(recorder.ctx, {
    ...buildDrawOptions(scene, DEFAULT_PLAN_PALETTE, overlay),
    rulers: false,
  })
  return recorder.fills
}

describe('a painted porch deck over a lower roof, in the plan canvas of its floor', () => {
  const deckAndColumns = [SAGE_HEX, ...columns.map(() => DEFAULT_PLAN_PALETTE.poche)]

  it('fills the deck with its finish after the lower roof', () => {
    expect(lowerRoofPieces.map(({ nodeId }) => nodeId)).toContain('roof:roof-wing')
    expect(columns.length).toBeGreaterThan(0)
    expect(fillsDrawn(SHOWN)).toEqual([
      ...lowerRoofPieces.map(() => DEFAULT_PLAN_PALETTE.surfaceFill),
      ...deckAndColumns,
    ])
  })

  it('keeps the finish of the deck when the roof lines are off and the lower roof is gone', () => {
    expect(fillsDrawn(ROOF_LINES_OFF)).toEqual(deckAndColumns)
  })
})

describe('a painted porch deck over a lower roof, in the SVG export of its floor', () => {
  const svg = new SvgPlanExporter().export(project, { floorIds: [UPPER_ID] }).content
  const shapes = [
    ...new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('[data-node-id]'),
  ]

  it('stands after every piece of the lower roof, in the surface fill and not in its finish', () => {
    const filled = shapes.filter(
      (shape) => shape.getAttribute('fill') === SVG_PLAN_PALETTE.surfaceFill,
    )

    expect(filled.map((shape) => shape.getAttribute('data-node-id'))).toEqual([
      ...lowerRoofPieces.map(({ nodeId }) => nodeId),
      `porch:${PORCH_ID}`,
    ])
    expect(svg).not.toContain(SAGE_HEX)
  })
})
