import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  deriveSceneGraph,
  elementPlanPrimitives,
  linePath,
  type RoomSceneNode,
  type WallSceneNode,
} from '../../core'
import { twoStory } from '../../core/roof/joined-roof-samples-test-support'
import { projectOf } from '../../core/scene/overlapping-roof-bodies-test-support'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { drawPlan } from './draw-plan'
import { PALETTE } from './draw-plan-element-primitives-test-support'
import { recordingContext } from './draw-plan-test-fixtures'
import { buildDrawOptions, type PlanScene } from './plan-scene'
import { emptyScene } from './plan-scene-test-support'

const SHOWN = { showGrid: false, showDimensions: true, showRoofLines: true }
const ROOF_LINES_OFF = { ...SHOWN, showRoofLines: false }

const house = projectOf(twoStory())
const lowerRoof = elementPlanPrimitives(deriveSceneGraph(house), BUILTIN_ELEMENT_KINDS, {
  floorId: 'upper',
}).filter(({ nodeId }) => nodeId === 'roof:roof-wing')

/** An upper wall whose center line is the abutting edge of the wing below. */
const wallOverTheAbutment = sceneNode<WallSceneNode>({
  id: 'wall:over-the-wing',
  kind: 'wall',
  floorId: 'upper',
  path: linePath({ x: 1000, y: 6000 }, { x: 9000, y: 6000 }),
  thickness: 114,
})

const roomOutline = [
  { x: 3000, y: 6000 },
  { x: 7000, y: 6000 },
  { x: 7000, y: 9000 },
  { x: 3000, y: 9000 },
]
const roomOverTheWing = sceneNode<RoomSceneNode>({
  id: 'room:over-the-wing',
  kind: 'room',
  floorId: 'upper',
  polygon: roomOutline,
  clearPolygon: roomOutline,
  area: 12_000_000,
})

const upperPlan: PlanScene = {
  ...emptyScene(),
  walls: [wallOverTheAbutment],
  rooms: [roomOverTheWing],
  elementPrimitives: lowerRoof,
}

function drawn(scene: PlanScene, overlay = SHOWN) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, { ...buildDrawOptions(scene, PALETTE, overlay), rulers: false })
  return recorder
}

/** Each fill and stroke of the picture as one comparable string, in paint order. */
function paintsOf(scene: PlanScene, overlay = SHOWN): string[] {
  return drawn(scene, overlay).paintedPaths.map((path) => JSON.stringify(path))
}

describe('a lower roof in the plan canvas of the floor above', () => {
  const roofPaints = paintsOf({ ...upperPlan, walls: [], rooms: [] })
  const floorPaints = paintsOf({ ...upperPlan, elementPrimitives: [] })

  it('paints the lower roof once, all of it before the room and the wall above it', () => {
    expect(roofPaints).toHaveLength(lowerRoof.length)
    expect(floorPaints).not.toHaveLength(0)
    expect(paintsOf(upperPlan)).toEqual([...roofPaints, ...floorPaints])
  })

  it('paints none of the lower roof while the roof lines are off', () => {
    expect(paintsOf(upperPlan, ROOF_LINES_OFF)).toEqual(floorPaints)
  })
})
