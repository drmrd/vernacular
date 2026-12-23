import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  createFloor,
  elementPlanPrimitives,
  porchSceneNode,
  roofSceneNode,
  type PlacedPlanPrimitive,
} from '../../core'
import { southBay } from '../../core/bay/bay-house-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { bayNodesOfHouse } from '../../core/scene/bay-scene-node-test-support'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import { hiddenPlanNodeIds, shownElementPrimitives } from './hidden-plan-nodes'

const ROOF_LINES_HIDDEN = { showGrid: true, showDimensions: true, showRoofLines: false }
const ROOF_LINES_SHOWN = { ...ROOF_LINES_HIDDEN, showRoofLines: true }

const GROUND = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })
const roof = roofSceneNode(sampleRoof(HIP_KINDS), GROUND)
const porch = porchSceneNode(samplePorch(), {
  floor: createFloor('Ground', {
    id: 'floor-1',
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
})
const [bay] = bayNodesOfHouse(southBay({ headHeight: 2200 }))

function primitivesOf(
  elements: Record<string, readonly never[]>,
  floorId: string,
): readonly PlacedPlanPrimitive[] {
  return elementPlanPrimitives({ elements }, BUILTIN_ELEMENT_KINDS, { floorId })
}

const bayPrimitives = primitivesOf({ bay: [bay!] as never[] }, bay!.floorId)
const roofPrimitives = primitivesOf({ roof: [roof] as never[] }, GROUND.id)
const porchPrimitives = primitivesOf({ porch: [porch] as never[] }, porch.floorId)
const all = [...roofPrimitives, ...porchPrimitives, ...bayPrimitives]

describe('the plan while the roof lines are switched off, for a house with a bay', () => {
  it('keeps every head line of the bay', () => {
    const shown = shownElementPrimitives(all, ROOF_LINES_HIDDEN)

    expect(bayPrimitives).toHaveLength(2)
    expect(shown.filter(({ nodeId }) => nodeId === bay!.id)).toEqual(bayPrimitives)
  })

  it('does not hide the bay node', () => {
    const hidden = hiddenPlanNodeIds({
      graph: sceneGraph({ elements: { bay: [bay!] as never[] } }),
      primitives: all,
      overlay: ROOF_LINES_HIDDEN,
    })

    expect(hidden.has(bay!.id)).toBe(false)
  })

  it('still drops every roof line and every roof line of the porch', () => {
    const shown = shownElementPrimitives(all, ROOF_LINES_HIDDEN)

    expect(shown.filter(({ nodeId }) => nodeId === roof.id)).toEqual([])
    expect(shown.filter(({ nodeId }) => nodeId === porch.id)).toEqual(
      porchPrimitives.filter(({ primitive }) => primitive.layer !== 'aboveWalls'),
    )
  })

  it('draws every primitive while the roof lines are shown', () => {
    expect(shownElementPrimitives(all, ROOF_LINES_SHOWN)).toEqual(all)
  })
})
