import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  createEmptyProject,
  deriveSceneGraph,
  elementPlanPrimitives,
  linePath,
  type Project,
  type RoomSceneNode,
  type WallSceneNode,
} from '../../core'
import { twoStory } from '../../core/roof/joined-roof-samples-test-support'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { drawPlan } from './draw-plan'
import { PALETTE } from './draw-plan-element-primitives-test-support'
import { recordingContext } from './draw-plan-test-fixtures'
import { buildDrawOptions, type PlanScene } from './plan-scene'
import { emptyScene } from './plan-scene-test-support'

const SHOWN = { showGrid: false, showDimensions: true, showRoofLines: true }
const ROOF_LINES_OFF = { ...SHOWN, showRoofLines: false }

const house: Project = {
  ...createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  }),
  ...twoStory(),
}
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
function paintsOf(scene: PlanScene): string[] {
  return drawn(scene).paintedPaths.map((path) => JSON.stringify(path))
}

describe('a lower roof in the plan canvas of the floor above', () => {
  it('paints all of the lower roof before the first paint of the room and the wall above it', () => {
    const picture = paintsOf(upperPlan)
    const roofAt = paintsOf({ ...upperPlan, walls: [], rooms: [] }).map((paint) =>
      picture.indexOf(paint),
    )
    const floorAt = paintsOf({ ...upperPlan, elementPrimitives: [] }).map((paint) =>
      picture.indexOf(paint),
    )

    expect(roofAt.length).toBeGreaterThan(0)
    expect(floorAt.length).toBeGreaterThan(0)
    expect([...roofAt, ...floorAt]).not.toContain(-1)
    expect(Math.max(...roofAt)).toBeLessThan(Math.min(...floorAt))
  })

  it('fills none of the lower roof while the roof lines are off', () => {
    expect(drawn(upperPlan).fills).toContain(PALETTE.surfaceFill)
    expect(drawn(upperPlan, ROOF_LINES_OFF).fills).not.toContain(PALETTE.surfaceFill)
  })
})
