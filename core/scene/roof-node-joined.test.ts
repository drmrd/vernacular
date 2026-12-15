import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../model/factories'
import type { Project } from '../model/types'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  sampleFloor,
  totalArea,
  twoStory,
  UPPER_FLOOR_ELEVATION_MM,
} from '../roof/joined-roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'
import { roofKind } from './roof-kind'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'

const MAIN_SOUTH_AREA_MM2 = 19_400_000
const GABLE_TOP_MM = 3700
const MAIN_WALL_Y_MM = 6000
const AREA_TOLERANCE_MM2 = 1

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

function smallestPlanY(node: RoofSceneNode): number {
  return Math.min(...node.planes.flatMap((plane) => plane.pieces.flat().map((p) => p.y)))
}

describe('the roof scene node of joined roof bodies', () => {
  const crossGabled = projectOf(oneStory([mainRoof(), crossGableRoof()]))

  it('keeps the part of the main south plane that the cross gable leaves uncovered', () => {
    const south = nodeOf(crossGabled, 'roof-sample').planes.find((p) => p.edgeId === 'south')
    const area = totalArea((south?.pieces ?? []).map((piece) => [...piece]))
    expect(Math.abs(area - MAIN_SOUTH_AREA_MM2)).toBeLessThanOrEqual(AREA_TOLERANCE_MM2)
  })

  it('holds the two valley lines between the main roof and the cross gable', () => {
    const lines = ['roof-sample', 'roof-gable'].flatMap((id) => nodeOf(crossGabled, id).lines)
    expect(lines.filter((line) => line.kind === 'valley')).toHaveLength(2)
  })

  it('gives the cross gable its one gable wall and its own top height', () => {
    const gable = nodeOf(crossGabled, 'roof-gable')
    expect(gable.gableWalls).toHaveLength(1)
    expect(gable.top).toBe(GABLE_TOP_MM)
  })

  it('runs the wing planes under the main eave to the wall at y = 6000', () => {
    const wing = nodeOf(projectOf(twoStory()), 'roof-wing')
    expect(smallestPlanY(wing)).toBe(MAIN_WALL_Y_MM)
  })

  it('leaves a roof that nothing joins as it is without the other bodies', () => {
    const upper = sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [mainRoof()] })
    const alone = roofSceneNode(mainRoof(), upper)
    expect(nodeOf(projectOf(twoStory()), 'roof-sample')).toEqual(alone)
  })

  it('keeps a node for a roof that an identical earlier roof covers entirely', () => {
    const twin = { ...mainRoof(), id: 'roof-twin' }
    const project = projectOf(oneStory([mainRoof(), twin]))
    const ids = nodesOf(deriveSceneGraph(project), roofKind).map((node) => node.roofId)
    expect(ids).toEqual(['roof-sample', 'roof-twin'])
  })

  it('gives a project of one roof the node of that roof alone', () => {
    const floor = sampleFloor('ground', 0, { roofs: [mainRoof()] })
    const single = projectOf({ floors: [floor] })
    expect(nodeOf(single, 'roof-sample')).toEqual(roofSceneNode(mainRoof(), floor))
  })
})
