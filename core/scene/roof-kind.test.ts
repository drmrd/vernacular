import { describe, expect, it } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createWall,
} from '../model/factories'
import type { Roof } from '../model/roof'
import type { Floor, Project, Wall } from '../model/types'
import { acceptedRoof } from '../roof/roof-rules'
import {
  GABLE_KINDS,
  HIP_KINDS,
  SAMPLE_PITCH,
  SAMPLE_PLATE_HEIGHT_MM,
  sampleRoof,
} from '../roof/roof-samples-test-support'
import { expectKindToCarry } from '../elements/element-kind-test-support'
import { nodesOf } from './nodes-of'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { sceneGraphHasGeometry } from './scene-graph-empty'
import { roofHit } from './roof-hit'
import { ROOF_KIND_ID, roofKind } from './roof-kind'
import { roofLabel } from './roof-label'
import { roofPlanPrimitives } from './roof-plan-primitives'
import type { RoofSceneNode } from './roof-scene-node'
import { roofSceneNode } from './roof-scene-node'
import { scopeSceneGraph } from './scene-scope'

const FIRST = 'f1'
const SECOND = 'f2'
const SECOND_ELEVATION_MM = 3000
const RAISED_ELEVATION_MM = 3000
const EAST_X_MM = 10000
const NORTH_MM = 6000
const MID_Y_MM = 3000
const THIN_MM = 114
const THICK_MM = 230
const STEEPER_PITCH = 0.75
const STEEPER_TOP_MM = 4950
const TALLER_CEILING_STEP_MM = 300
const SLIVER_LENGTH_MM = 1000
const SLIVER_HEIGHT_MM = 0.1

function projectOf(floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors }
}

function floorOf(id: string, roofs: Roof[], extra: Partial<Floor> = {}): Floor {
  return { ...createFloor('Floor', { id, elevation: 0 }), roofs, ...extra }
}

function eastWall(thickness: number): Wall {
  return createWall(
    { x: EAST_X_MM, y: 0 },
    { x: EAST_X_MM, y: NORTH_MM },
    { id: 'wall-east', thickness },
  )
}

function southWall(thickness: number): Wall {
  return createWall({ x: 0, y: 0 }, { x: EAST_X_MM, y: 0 }, { id: 'wall-south', thickness })
}

function interiorWall(): Wall {
  return createWall({ x: 2000, y: MID_Y_MM }, { x: 8000, y: MID_Y_MM }, { id: 'wall-interior' })
}

function sofa(): ReturnType<typeof createFurnitureInstance> {
  return createFurnitureInstance({
    id: 'sofa-1',
    assetRef: { scope: 'project', contentHash: 'sofac0de' },
    position: { x: 1500, y: 900 },
    footprint: { width: 2000, depth: 900 },
    rotation: 0,
    elevationZ: 0,
    height: 800,
  })
}

function withFloor(project: Project, floorId: string, change: Partial<Floor>): Project {
  return {
    ...project,
    floors: project.floors.map((floor) => (floor.id === floorId ? { ...floor, ...change } : floor)),
  }
}

function thinRoof(): Roof {
  return {
    id: 'roof-thin',
    outline: [
      { id: 'a', start: { x: 0, y: 0 }, kind: 'gable' },
      { id: 'b', start: { x: SLIVER_LENGTH_MM, y: 0 }, kind: 'eave' },
      { id: 'c', start: { x: SLIVER_LENGTH_MM / 2, y: SLIVER_HEIGHT_MM }, kind: 'eave' },
    ],
    pitch: SAMPLE_PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
  }
}

function eastGableThickness(node: RoofSceneNode | undefined): number | undefined {
  return node?.gableWalls.find((gable) => gable.edgeId === 'east')?.thickness
}

describe('the roof element kind', () => {
  it('is registered under the roof kind id', () => {
    expect(roofKind.id).toBe(ROOF_KIND_ID)
    expect(ROOF_KIND_ID).toBe('roof')
  })

  it('holds one node for the roof of a floor, at the roof kind of the scene graph', () => {
    const project = projectOf([floorOf(FIRST, [sampleRoof(HIP_KINDS)])])

    const nodes = nodesOf(deriveSceneGraph(project), roofKind)

    expect(nodes).toHaveLength(1)
    expect(nodes[0]).toMatchObject({
      id: 'roof:roof-sample',
      element: { kind: 'roof', id: 'roof-sample' },
      floorId: FIRST,
    })
  })

  it('carries the hit fields and the label of a roof', () => {
    const project = projectOf([
      floorOf(FIRST, [
        sampleRoof(HIP_KINDS, { id: 'roof-a' }),
        sampleRoof(GABLE_KINDS, { id: 'roof-b' }),
      ]),
    ])

    const nodes = nodesOf(deriveSceneGraph(project), roofKind)

    expectKindToCarry({ kind: roofKind, hit: roofHit, label: roofLabel, nodes })
  })

  it('holds the nodes of two floors in floor order', () => {
    const project = projectOf([
      floorOf(FIRST, [sampleRoof(HIP_KINDS, { id: 'roof-a' })]),
      {
        ...floorOf(SECOND, [sampleRoof(HIP_KINDS, { id: 'roof-b' })]),
        elevation: SECOND_ELEVATION_MM,
      },
    ])

    const nodes = nodesOf(deriveSceneGraph(project), roofKind)

    expect(nodes.map((node) => [node.roofId, node.floorId])).toEqual([
      ['roof-a', FIRST],
      ['roof-b', SECOND],
    ])
  })

  it('gives no node for a roof that the roof rules reject, and still derives the others', () => {
    const project = projectOf([
      floorOf(FIRST, [
        sampleRoof(HIP_KINDS, { id: 'roof-flat', pitch: 0 }),
        sampleRoof(HIP_KINDS, { id: 'roof-good' }),
      ]),
    ])

    const nodes = nodesOf(deriveSceneGraph(project), roofKind)

    expect(nodes.map((node) => node.roofId)).toEqual(['roof-good'])
  })

  it('gives no node for a roof that the rules accept but that is too thin to have a face, and still derives the others', () => {
    const thin = thinRoof()
    const floor = floorOf(FIRST, [thin, sampleRoof(HIP_KINDS, { id: 'roof-good' })])

    expect(acceptedRoof(thin)).toBeDefined()
    expect(roofSceneNode(thin, floor).lines).toHaveLength(0)
    const nodes = nodesOf(deriveSceneGraph(projectOf([floor])), roofKind)

    expect(nodes.map((node) => node.roofId)).toEqual(['roof-good'])
  })

  it('gives the plan primitives that the roof function gives for the same node and floor', () => {
    const project = projectOf([floorOf(FIRST, [sampleRoof(HIP_KINDS)])])
    const [node] = nodesOf(deriveSceneGraph(project), roofKind)
    if (node === undefined) throw new Error('the roof has no node')
    const context = { floorId: FIRST }

    expect(roofKind.planPrimitives(node, context)).toEqual(roofPlanPrimitives(node, context))
    expect(roofKind.planPrimitives(node, context)).not.toHaveLength(0)
  })

  it('leaves the roof kind out of a graph with no roof', () => {
    const graph = deriveSceneGraph(projectOf([floorOf(FIRST, [])]))

    expect('roof' in graph.elements).toBe(false)
  })

  it('leaves the chimney kind out of a graph with roofs and no stack', () => {
    const graph = deriveSceneGraph(projectOf([floorOf(FIRST, [sampleRoof(HIP_KINDS)])]))

    expect('roof' in graph.elements).toBe(true)
    expect('chimney' in graph.elements).toBe(false)
  })
})

describe('scene graph geometry with roofs', () => {
  it('counts a graph holding only roof nodes as having geometry', () => {
    const graph = deriveSceneGraph(projectOf([floorOf(FIRST, [sampleRoof(HIP_KINDS)])]))

    expect(graph.walls).toHaveLength(0)
    expect(sceneGraphHasGeometry(graph)).toBe(true)
  })

  it('counts a graph with a floor and no roof as having no geometry', () => {
    expect(sceneGraphHasGeometry(deriveSceneGraph(projectOf([floorOf(FIRST, [])])))).toBe(false)
  })
})

describe('scopeSceneGraph with roofs', () => {
  const project = projectOf([
    floorOf(FIRST, [sampleRoof(HIP_KINDS)]),
    { ...floorOf(SECOND, []), elevation: SECOND_ELEVATION_MM },
  ])

  it('drops the roof node of a floor that the scope leaves out', () => {
    const scoped = scopeSceneGraph(deriveSceneGraph(project), (floorId) => floorId === SECOND)

    expect(nodesOf(scoped, roofKind)).toHaveLength(0)
    expect('roof' in scoped.elements).toBe(false)
  })

  it('keeps the roof node of a floor that the scope keeps', () => {
    const scoped = scopeSceneGraph(deriveSceneGraph(project), (floorId) => floorId === FIRST)

    expect(nodesOf(scoped, roofKind).map((node) => node.floorId)).toEqual([FIRST])
  })
})

describe('createSceneGraphDeriver with roofs', () => {
  const gableRoof = sampleRoof(GABLE_KINDS)
  const base = projectOf([floorOf(FIRST, [gableRoof], { walls: [eastWall(THIN_MM)] })])

  it('keeps the roof array and its node after a furniture edit', () => {
    const derive = createSceneGraphDeriver()
    const first = derive(base)

    const second = derive(withFloor(base, FIRST, { furniture: [sofa()] }))

    expect(nodesOf(first, roofKind)).toHaveLength(1)
    expect(nodesOf(second, roofKind)).toBe(nodesOf(first, roofKind))
    expect(nodesOf(second, roofKind)[0]).toBe(nodesOf(first, roofKind)[0])
  })

  it('keeps the roof array and its node after a wall edit away from any gable edge', () => {
    const derive = createSceneGraphDeriver()
    const first = derive(base)
    const walls = [eastWall(THIN_MM), interiorWall()]

    const second = derive(withFloor(base, FIRST, { walls }))

    expect(nodesOf(first, roofKind)).toHaveLength(1)
    expect(eastGableThickness(nodesOf(first, roofKind)[0])).toBe(THIN_MM)
    expect(nodesOf(second, roofKind)).toBe(nodesOf(first, roofKind))
    expect(nodesOf(second, roofKind)[0]).toBe(nodesOf(first, roofKind)[0])
  })

  it('gives a new node with a new top after the pitch of the roof changes', () => {
    const derive = createSceneGraphDeriver()
    const first = derive(base)
    const steeper = { ...gableRoof, pitch: STEEPER_PITCH }

    const second = derive(withFloor(base, FIRST, { roofs: [steeper] }))

    expect(nodesOf(second, roofKind)[0]).not.toBe(nodesOf(first, roofKind)[0])
    expect(nodesOf(second, roofKind)[0]?.top).toBe(STEEPER_TOP_MM)
  })

  it('gives a new node after the elevation of the host floor changes', () => {
    const derive = createSceneGraphDeriver()
    const first = derive(base)

    const second = derive(withFloor(base, FIRST, { elevation: RAISED_ELEVATION_MM }))

    expect(nodesOf(second, roofKind)[0]).not.toBe(nodesOf(first, roofKind)[0])
  })

  it('gives a new node with the new thickness after the wall under a gable edge thickens', () => {
    const derive = createSceneGraphDeriver()
    const first = derive(base)

    const second = derive(withFloor(base, FIRST, { walls: [eastWall(THICK_MM)] }))

    expect(nodesOf(second, roofKind)[0]).not.toBe(nodesOf(first, roofKind)[0])
    expect(eastGableThickness(nodesOf(first, roofKind)[0])).toBe(THIN_MM)
    expect(eastGableThickness(nodesOf(second, roofKind)[0])).toBe(THICK_MM)
  })
})

describe('roof node reuse by the roof deriver', () => {
  const eaveWalled = projectOf([
    floorOf(FIRST, [sampleRoof(GABLE_KINDS)], { walls: [eastWall(THIN_MM), southWall(THIN_MM)] }),
  ])

  it('keeps the node after the wall under an eaves edge changes', () => {
    const derive = createSceneGraphDeriver()
    const first = derive(eaveWalled)

    const second = derive(
      withFloor(eaveWalled, FIRST, { walls: [eastWall(THIN_MM), southWall(THICK_MM)] }),
    )

    expect(nodesOf(first, roofKind)).toHaveLength(1)
    expect(nodesOf(second, roofKind)[0]).toBe(nodesOf(first, roofKind)[0])
  })

  it('gives a new array that keeps the first node and renews the second when only the second roof changes', () => {
    const roofs = [
      sampleRoof(GABLE_KINDS, { id: 'roof-a' }),
      sampleRoof(GABLE_KINDS, { id: 'roof-b' }),
    ]
    const project = projectOf([floorOf(FIRST, roofs)])
    const derive = createSceneGraphDeriver()
    const first = nodesOf(derive(project), roofKind)
    const steeper = { ...roofs[1], pitch: STEEPER_PITCH } as Roof

    const second = nodesOf(
      derive(withFloor(project, FIRST, { roofs: [roofs[0], steeper] as Roof[] })),
      roofKind,
    )

    expect(second).not.toBe(first)
    expect(second[0]).toBe(first[0])
    expect(second[1]).not.toBe(first[1])
    expect(second[1]?.top).toBe(STEEPER_TOP_MM)
  })

  it('gives a new node after the default ceiling height of the host floor changes', () => {
    const derive = createSceneGraphDeriver()
    const first = derive(eaveWalled)
    const ceiling = (eaveWalled.floors[0]?.defaultCeilingHeight ?? 0) + TALLER_CEILING_STEP_MM

    const second = derive(withFloor(eaveWalled, FIRST, { defaultCeilingHeight: ceiling }))

    expect(nodesOf(second, roofKind)[0]).not.toBe(nodesOf(first, roofKind)[0])
  })
})
