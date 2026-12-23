import { describe, expect, it } from 'vitest'
import type { PlanPrimitive } from '../elements/plan-primitive'
import { colorFromHex } from '../color/color'
import { createFloor } from '../model/factories'
import { solidTreatment } from '../model/paint'
import type { Point, Project } from '../model/types'
import {
  oneStory,
  sampleFloor,
  UPPER_FLOOR_ELEVATION_MM,
} from '../roof/joined-roof-samples-test-support'
import { gutteredHipRoof } from '../roof/roof-gutter-samples-test-support'
import { isSamePointSet } from '../roof/roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { projectOf } from './overlapping-roof-bodies-test-support'
import { roofKind } from './roof-kind'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofSceneNode, withFloorAbove, type RoofSceneNode } from './roof-scene-node'
import { deriveSceneGraph } from './scene-graph'

const HOST = 'ground'
const UPPER = 'upper'
const LINING_KEY = 'roof-gutter:gutter-hip'

/** The floors of the four troughs of the hip roof, each from its eave line 200 mm in. */
const TROUGH_FLOORS: readonly (readonly Point[])[] = [
  [
    { x: -400, y: -400 },
    { x: 10400, y: -400 },
    { x: 10200, y: -200 },
    { x: -200, y: -200 },
  ],
  [
    { x: 10400, y: -400 },
    { x: 10400, y: 8400 },
    { x: 10200, y: 8200 },
    { x: 10200, y: -200 },
  ],
  [
    { x: 10400, y: 8400 },
    { x: -400, y: 8400 },
    { x: -200, y: 8200 },
    { x: 10200, y: 8200 },
  ],
  [
    { x: -400, y: 8400 },
    { x: -400, y: -400 },
    { x: -200, y: -200 },
    { x: -200, y: 8200 },
  ],
]

const floor = createFloor('Ground', { id: HOST, elevation: 0, defaultCeilingHeight: 3000 })
const node = withFloorAbove(roofSceneNode(gutteredHipRoof(), floor), UPPER)

function polygonsOf(primitives: readonly PlanPrimitive[]) {
  return primitives.flatMap((primitive) => (primitive.shape === 'polygon' ? [primitive] : []))
}

function fillsOfTroughs(primitives: readonly PlanPrimitive[]) {
  return polygonsOf(primitives).filter(({ points }) =>
    TROUGH_FLOORS.some((trough) => isSamePointSet(points, trough)),
  )
}

function houseWithUpperFloor(paint?: Project['paint']): Project {
  const floors = oneStory([gutteredHipRoof()]).floors.map((ground) => ({ ...ground, id: HOST }))
  const upper = sampleFloor(UPPER, UPPER_FLOOR_ELEVATION_MM)
  const project = projectOf({ floors: [...floors, upper] })
  return paint === undefined ? project : { ...project, paint }
}

function derivedNodeOf(project: Project): RoofSceneNode {
  const [derived] = nodesOf(deriveSceneGraph(project), roofKind)
  if (derived === undefined) throw new Error('no roof node')
  return derived
}

describe('the troughs of a lower roof in the plan of the floor above', () => {
  it('are each filled as a plane is, and are not filled on the host floor', () => {
    const above = roofPlanPrimitives(node, { floorId: UPPER })
    const [planePiece] = polygonsOf(above)

    const fills = fillsOfTroughs(above)

    expect(fills).toHaveLength(TROUGH_FLOORS.length)
    expect(fills.map(({ style, layer }) => ({ style, layer }))).toEqual(
      TROUGH_FLOORS.map(() => ({ style: { fill: 'surfaceFill' }, layer: planePiece?.layer })),
    )
    expect(fillsOfTroughs(roofPlanPrimitives(node, { floorId: HOST }))).toEqual([])
  })

  it('add one polygon each to the plane pieces, all before the lines', () => {
    const shapes = roofPlanPrimitives(node, { floorId: UPPER }).map(({ shape }) => shape)
    const pieceCount = node.planes.flatMap((plane) => plane.pieces).length

    expect(shapes).toEqual([
      ...Array.from({ length: pieceCount + TROUGH_FLOORS.length }, () => 'polygon'),
      ...node.lines.map(() => 'polyline'),
    ])
  })

  it('are filled and drawn the same when the lining has a saved finish', () => {
    const copper = solidTreatment(colorFromHex('#8c5a3c'), 'satin')
    const painted = derivedNodeOf(houseWithUpperFloor({ [LINING_KEY]: copper }))
    const bare = derivedNodeOf(houseWithUpperFloor())

    const above = roofPlanPrimitives(painted, { floorId: UPPER })

    expect(fillsOfTroughs(above)).toHaveLength(TROUGH_FLOORS.length)
    expect(above).toEqual(roofPlanPrimitives(bare, { floorId: UPPER }))
    expect(roofPlanPrimitives(painted, { floorId: HOST })).toEqual(
      roofPlanPrimitives(bare, { floorId: HOST }),
    )
  })
})
