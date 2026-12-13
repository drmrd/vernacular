import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  createFloor,
  elementPlanPrimitives,
  porchSceneNode,
  roofSceneNode,
  type DimensionSceneNode,
  type PlacedPlanPrimitive,
} from '../../core'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { tracedUnderlayNode } from './overlay-element-fixtures-test-support'
import { hiddenPlanNodeIds, shownElementPrimitives } from './hidden-plan-nodes'

const EVERYTHING_SHOWN = { showGrid: true, showDimensions: true, showRoofLines: true }
const ROOF_LINES_HIDDEN = { ...EVERYTHING_SHOWN, showRoofLines: false }
const DIMENSIONS_HIDDEN = { ...EVERYTHING_SHOWN, showDimensions: false }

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

function dimension(id: string): DimensionSceneNode {
  return sceneNode<DimensionSceneNode>({
    id,
    kind: 'dimension',
    floorId: 'g',
    start: { x: 0, y: 0 },
    end: { x: 1000, y: 0 },
    offset: 0,
    length: 1000,
  })
}

const dimensions = [dimension('dimension:d1'), dimension('dimension:d2')]
const graph = sceneGraph({ dimensions, elements: { roof: [roof], porch: [porch] } })
const roofPrimitives = elementPlanPrimitives(
  { elements: { roof: [roof] } },
  BUILTIN_ELEMENT_KINDS,
  {
    floorId: GROUND.id,
  },
)
const porchPrimitives = elementPlanPrimitives(
  { elements: { porch: [porch] } },
  BUILTIN_ELEMENT_KINDS,
  { floorId: porch.floorId },
)
const primitives: readonly PlacedPlanPrimitive[] = [...roofPrimitives, ...porchPrimitives]

function hiddenWith(overlay: typeof EVERYTHING_SHOWN, drawn = primitives): ReadonlySet<string> {
  return hiddenPlanNodeIds({ graph, primitives: drawn, overlay })
}

describe('shownElementPrimitives', () => {
  it('keeps every primitive while the roof lines show', () => {
    expect(shownElementPrimitives(primitives, EVERYTHING_SHOWN)).toEqual(primitives)
  })

  it('drops the roof lines and keeps the porch deck when the roof lines are hidden', () => {
    const shown = shownElementPrimitives(primitives, ROOF_LINES_HIDDEN)

    expect(shown.some((entry) => entry.nodeId === roof.id)).toBe(false)
    expect(shown.some((entry) => entry.nodeId === porch.id)).toBe(true)
  })
})

describe('hiddenPlanNodeIds', () => {
  it('hides the roof node when the roof lines are hidden', () => {
    expect(hiddenWith(ROOF_LINES_HIDDEN).has(roof.id)).toBe(true)
  })

  it('does not hide a porch when the roof lines are hidden, because its deck is still drawn', () => {
    expect(hiddenWith(ROOF_LINES_HIDDEN).has(porch.id)).toBe(false)
  })

  it('hides every dimension node when the dimensions are hidden', () => {
    expect(hiddenWith(DIMENSIONS_HIDDEN)).toEqual(new Set(['dimension:d1', 'dimension:d2']))
  })

  it('does not hide a node of a kind that has no primitives', () => {
    expect(hiddenWith(ROOF_LINES_HIDDEN, porchPrimitives)).toEqual(new Set())
  })

  it('hides nothing when every control is on', () => {
    expect(hiddenWith(EVERYTHING_SHOWN)).toEqual(new Set())
  })

  it('hides an underlay the user switched to not visible', () => {
    const underlay = { ...tracedUnderlayNode(), visible: false }

    const hidden = hiddenPlanNodeIds({
      graph: sceneGraph({ underlays: [underlay] }),
      primitives: [],
      overlay: EVERYTHING_SHOWN,
    })

    expect(hidden.has(underlay.id)).toBe(true)
  })

  it('does not hide a visible underlay', () => {
    const underlay = tracedUnderlayNode()

    const hidden = hiddenPlanNodeIds({
      graph: sceneGraph({ underlays: [underlay] }),
      primitives: [],
      overlay: EVERYTHING_SHOWN,
    })

    expect(hidden.has(underlay.id)).toBe(false)
  })
})
