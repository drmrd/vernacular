import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import {
  joinedSamplePorch,
  mainRoof,
  oneStory,
  roofOfCorners,
  sampleFloor,
  totalArea,
  UPPER_FLOOR_ELEVATION_MM,
} from '../roof/joined-roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import type { PorchSceneNode } from './porch-scene-node'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { roofKind } from './roof-kind'
import { roofPlanPrimitives } from './roof-plan-primitives'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const PORCH_ID = 'porch-joined'
const FAR_OFFSET_MM = 30_000
const FAR_SIDE_MM = 4000
const STEEPER_PITCH = 0.9
const SOUTH_LIMIT_MM = -200
const AREA_LOST_MM2 = 560_000
const AREA_TOLERANCE_MM2 = 1
const SIDE_FLOOR_LOWERED_MM = -500
const UNRELATED_FLOOR_MM = -3000
const UNRELATED_FLOOR_LOWERED_MM = -4000
const TALLER_CEILING_MM = 3200

const registry = createElementKindRegistry([roofKind, porchKind])

function projectOf(building: Pick<Project, 'floors'>): Project {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...empty, ...building }
}

function farRoof(): Roof {
  const corner = (x: number, y: number) => ({
    point: { x: FAR_OFFSET_MM + x, y },
    kind: 'eave' as const,
  })
  return roofOfCorners('roof-far', [
    corner(0, 0),
    corner(FAR_SIDE_MM, 0),
    corner(FAR_SIDE_MM, FAR_SIDE_MM),
    corner(0, FAR_SIDE_MM),
  ])
}

function porchNodeOf(project: Project): PorchSceneNode {
  const [node] = nodesOf(createSceneGraphDeriver(registry).derive(project), porchKind)
  if (node === undefined) throw new Error('no porch node')
  return node
}

function mainNodeOf(project: Project): RoofSceneNode {
  const graph = createSceneGraphDeriver(registry).derive(project)
  const node = nodesOf(graph, roofKind).find((n) => n.roofId === 'roof-sample')
  if (node === undefined) throw new Error('no main roof node')
  return node
}

function southArea(node: RoofSceneNode): number {
  const south = node.planes.find((plane) => plane.edgeId === 'south')
  return totalArea((south?.pieces ?? []).map((piece) => [...piece]))
}

function southPieceYs(node: RoofSceneNode | undefined): number[] {
  const south = node?.planes.find((plane) => plane.edgeId === 'south')
  return (south?.pieces ?? []).flatMap((piece) => piece.map((point) => point.y))
}

describe('a porch roof joined to the house roofs', () => {
  const joined = projectOf(oneStory([mainRoof()], [joinedSamplePorch()]))

  it('keeps no south plane piece of the porch roof beyond the main eave line', () => {
    const ys = southPieceYs(porchNodeOf(joined).roof)
    expect(ys.length).toBeGreaterThan(0)
    expect(ys.every((y) => y <= SOUTH_LIMIT_MM)).toBe(true)
  })

  it('takes 560,000 square millimeters from the main south plane', () => {
    const alone = projectOf(oneStory([mainRoof()]))
    const lost = southArea(mainNodeOf(alone)) - southArea(mainNodeOf(joined))
    expect(Math.abs(lost - AREA_LOST_MM2)).toBeLessThanOrEqual(AREA_TOLERANCE_MM2)
  })

  it('keeps the porch id and the porch roof surface references', () => {
    const roof = porchNodeOf(joined).roof
    expect(roof?.roofId).toBe(PORCH_ID)
    const south = roof?.planes.find((plane) => plane.edgeId === 'south')
    expect(south?.surface).toEqual({ kind: 'porch-roof', porchId: PORCH_ID, edgeId: 'south' })
  })

  it('draws the porch roof solid on the floor above and no deck, columns, or steps', () => {
    const upper = sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM)
    const [ground] = oneStory([mainRoof()], [joinedSamplePorch()]).floors
    if (ground === undefined) throw new Error('no ground floor')
    const node = porchNodeOf(projectOf({ floors: [ground, upper] }))

    const primitives = porchPlanPrimitives(node, { floorId: 'upper' })

    expect(node.roof?.floorAboveId).toBe('upper')
    expect(primitives.length).toBeGreaterThan(0)
    expect(primitives).toEqual(roofPlanPrimitives(node.roof as RoofSceneNode, { floorId: 'upper' }))
  })
})

describe('reusing the porch node of a joined porch roof', () => {
  const withFar = projectOf(oneStory([mainRoof(), farRoof()], [joinedSamplePorch()]))

  function steeperRoof(project: Project, roofId: string): Project {
    const [floor] = project.floors
    if (floor === undefined) throw new Error('no floor')
    const roofs = (floor.roofs ?? []).map((roof) =>
      roof.id === roofId ? { ...roof, pitch: STEEPER_PITCH } : roof,
    )
    return { ...project, floors: [{ ...floor, roofs }] }
  }

  it('keeps the porch node when a far roof changes', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const before = nodesOf(derive(withFar), porchKind)
    const after = nodesOf(derive(steeperRoof(withFar, 'roof-far')), porchKind)
    expect(after[0]).toBe(before[0])
  })

  it('rebuilds the porch node when main changes', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const before = nodesOf(derive(withFar), porchKind)
    const after = nodesOf(derive(steeperRoof(withFar, 'roof-sample')), porchKind)
    expect(after[0]).not.toBe(before[0])
  })
})

describe('reusing the porch node when its surroundings change', () => {
  const porch = joinedSamplePorch()
  const ground = sampleFloor('ground', 0, { porches: [porch] })
  const upper = sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM)
  const side = (contents: { roofs: Roof[] }, change: Partial<Floor> = {}): Floor => ({
    ...sampleFloor('side', 0, contents),
    ...change,
  })
  const withoutPlate = (): Roof => {
    const roof: Roof = { ...mainRoof() }
    delete roof.plateHeight
    return roof
  }

  function derivedTwice(first: Floor[], second: Floor[]) {
    const { derive } = createSceneGraphDeriver(registry)
    const porchOf = (floors: Floor[]) => porchNodeInGraph(derive(projectOf({ floors })))
    return { before: porchOf(first), after: porchOf(second) }
  }

  function porchNodeInGraph(
    graph: ReturnType<ReturnType<typeof createSceneGraphDeriver>['derive']>,
  ) {
    const [node] = nodesOf(graph, porchKind)
    if (node === undefined) throw new Error('no porch node')
    return node
  }

  it('gives a new node naming the floor above when one is added', () => {
    const { before, after } = derivedTwice([ground], [ground, upper])
    expect(after).not.toBe(before)
    expect(after.roof?.floorAboveId).toBe('upper')
  })

  it('gives a new node without a floor above when the floor above is removed', () => {
    const { before, after } = derivedTwice([ground, upper], [ground])
    expect(after).not.toBe(before)
    expect(after.roof?.floorAboveId).toBeUndefined()
  })

  it('gives a new node when the floor of an overlapping main roof changes elevation', () => {
    const roofs = [mainRoof()]
    const { before, after } = derivedTwice(
      [ground, side({ roofs })],
      [ground, side({ roofs }, { elevation: SIDE_FLOOR_LOWERED_MM })],
    )
    expect(after).not.toBe(before)
  })

  it('gives a new node when the ceiling height under an overlapping main roof changes', () => {
    const roofs = [withoutPlate()]
    const { before, after } = derivedTwice(
      [ground, side({ roofs })],
      [ground, side({ roofs }, { defaultCeilingHeight: TALLER_CEILING_MM })],
    )
    expect(after).not.toBe(before)
  })

  it('keeps the node when an unrelated floor changes', () => {
    const unrelated = sampleFloor('unrelated', UNRELATED_FLOOR_MM)
    const { before, after } = derivedTwice(
      [ground, upper, unrelated],
      [ground, upper, { ...unrelated, elevation: UNRELATED_FLOOR_LOWERED_MM }],
    )
    expect(after).toBe(before)
  })
})
