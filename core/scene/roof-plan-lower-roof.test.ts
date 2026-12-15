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
import { nodesOf } from './nodes-of'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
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

describe('a lower roof in the plan of the floor above', () => {
  const house = projectOf(twoStory())
  const wing = nodeOf(house, 'roof-wing')

  it('draws one solid polygon for each plane piece and a solid outline for each line', () => {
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
    expect(primitives.every(({ layer }) => layer === 'aboveWalls')).toBe(true)
  })

  it('keeps the dashed lines and draws no polygon on its own floor', () => {
    const primitives = roofPlanPrimitives(wing, { floorId: 'ground' })

    expect(primitives).toHaveLength(wing.lines.length)
    expect(shapesOf(primitives, 'polygon')).toHaveLength(0)
    expect(primitives.every(({ style }) => style.dash === 'hidden')).toBe(true)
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
