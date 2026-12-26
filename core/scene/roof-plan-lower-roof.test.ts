import { describe, expect, it } from 'vitest'
import type { PlanPrimitive } from '../elements/plan-primitive'
import { createEmptyProject } from '../model/factories'
import type { Project } from '../model/types'
import {
  mainRoof,
  sampleFloor,
  twoStory,
  UPPER_FLOOR_ELEVATION_MM,
  wingRoof,
} from '../roof/joined-roof-samples-test-support'
import { gutteredHipRoof } from '../roof/roof-gutter-samples-test-support'
import { nodesOf } from './nodes-of'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofKind } from './roof-kind'
import { roofSceneNode, withFloorAbove, type RoofSceneNode } from './roof-scene-node'
import { deriveSceneGraph } from './scene-graph'

const SHARED_ELEVATION_MM = UPPER_FLOOR_ELEVATION_MM

function projectOf(building: Pick<Project, 'floors'>): Project {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...empty, ...building }
}

function nodeOf(project: Project, roofId: string): RoofSceneNode {
  const node = nodesOf(deriveSceneGraph(project), roofKind).find((n) => n.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

function shapesOf(primitives: readonly PlanPrimitive[], shape: PlanPrimitive['shape']) {
  return primitives.filter((primitive) => primitive.shape === shape)
}

/** The hip roof with its box gutters, on a ground floor with a floor above it. */
function gutteredLowerRoof(): RoofSceneNode {
  const floor = sampleFloor('ground', 0)
  return withFloorAbove(roofSceneNode(gutteredHipRoof(), floor), 'upper')
}

describe('a lower roof in the plan of the floor above', () => {
  const house = projectOf(twoStory())
  const wing = nodeOf(house, 'roof-wing')

  it('draws a solid polygon for each plane piece, then a solid outline for each line, below the rooms', () => {
    const primitives = roofPlanPrimitives(wing, { floorId: 'upper' })
    const pieceCount = wing.planes.flatMap((plane) => plane.pieces).length

    const polygons = shapesOf(primitives, 'polygon')
    const polylines = shapesOf(primitives, 'polyline')
    expect(pieceCount).toBeGreaterThan(0)
    expect(polygons).toHaveLength(pieceCount)
    expect(polygons.every(({ style }) => style.fill === 'surfaceFill')).toBe(true)
    expect(polylines).toHaveLength(wing.lines.length)
    expect(
      polylines.every(({ style }) => style.stroke === 'outline' && style.dash === undefined),
    ).toBe(true)
    expect(primitives).toEqual([...polygons, ...polylines])
    expect(primitives.filter(({ layer }) => layer !== 'belowRooms')).toEqual([])
  })

  it('draws the floor of a box gutter below the rooms with the rest of a guttered roof', () => {
    const guttered = gutteredLowerRoof()
    const pieceCount = guttered.planes.flatMap((plane) => plane.pieces).length

    const above = roofPlanPrimitives(guttered, { floorId: 'upper' })

    expect(shapesOf(above, 'polygon').length).toBeGreaterThan(pieceCount)
    expect(above.filter(({ layer }) => layer !== 'belowRooms')).toEqual([])
  })

  it('marks every fill and line to hide with the roof lines, on the floor above and its own', () => {
    for (const floorId of ['upper', 'ground']) {
      const primitives = roofPlanPrimitives(wing, { floorId })

      expect(primitives.length).toBeGreaterThan(0)
      expect(primitives.filter((primitive) => !primitive.hidesWithRoofLines)).toEqual([])
    }
  })

  it('marks the floor of a box gutter with the rest of a guttered roof', () => {
    const guttered = gutteredLowerRoof()
    const pieceCount = guttered.planes.flatMap((plane) => plane.pieces).length

    const above = roofPlanPrimitives(guttered, { floorId: 'upper' })
    const onHost = roofPlanPrimitives(guttered, { floorId: 'ground' })

    expect(shapesOf(above, 'polygon').length).toBeGreaterThan(pieceCount)
    expect(onHost.length).toBeGreaterThan(0)
    expect([...above, ...onHost].filter((primitive) => !primitive.hidesWithRoofLines)).toEqual([])
  })

  it('keeps the dashed lines above the walls and draws no polygon on its own floor', () => {
    const primitives = roofPlanPrimitives(wing, { floorId: 'ground' })

    expect(primitives).toHaveLength(wing.lines.length)
    expect(shapesOf(primitives, 'polygon')).toHaveLength(0)
    expect(primitives.every(({ style }) => style.dash === 'hidden')).toBe(true)
    expect(primitives.every(({ layer }) => layer === 'aboveWalls')).toBe(true)
  })

  it('draws nothing of the main roof on the floor below it', () => {
    const main = nodeOf(house, 'roof-sample')

    expect(roofPlanPrimitives(main, { floorId: 'ground' })).toEqual([])
  })

  it('names no floor above for a roof on the top floor', () => {
    expect(nodeOf(house, 'roof-sample').floorAboveId).toBeUndefined()
    expect(wing.floorAboveId).toBe('upper')
  })

  it('takes the first floor in the list when two floors share the elevation above', () => {
    const floors = [
      sampleFloor('ground', 0, { roofs: [wingRoof()] }),
      sampleFloor('second-a', SHARED_ELEVATION_MM, { roofs: [mainRoof()] }),
      sampleFloor('second-b', SHARED_ELEVATION_MM),
    ]

    expect(nodeOf(projectOf({ floors }), 'roof-wing').floorAboveId).toBe('second-a')
  })
})
