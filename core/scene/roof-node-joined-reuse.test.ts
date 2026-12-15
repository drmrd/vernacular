import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  roofOfCorners,
  twoStory,
} from '../roof/joined-roof-samples-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'

const FAR_OFFSET_MM = 30_000
const FAR_SIDE_MM = 4000
const STEEPER_PITCH = 0.9
const LOWERED_ELEVATION_MM = -500
const NO_PLAN_GEOMETRY = { planGeometry: [] }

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

function steeper(roof: Roof): Roof {
  return { ...roof, pitch: STEEPER_PITCH }
}

const threeBodies = (): Project => projectOf(oneStory([mainRoof(), crossGableRoof(), farRoof()]))

function withRoofSteeper(project: Project, roofId: string): Project {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('no floor')
  const roofs = (floor.roofs ?? []).map((roof) => (roof.id === roofId ? steeper(roof) : roof))
  return { ...project, floors: [{ ...floor, roofs }, ...project.floors.slice(1)] }
}

function byId(nodes: readonly RoofSceneNode[], roofId: string): RoofSceneNode {
  const node = nodes.find((candidate) => candidate.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

function derivedTwice(first: Project, second: Project) {
  const derive = roofKind.createNodeDeriver()
  return { before: derive(first, NO_PLAN_GEOMETRY), after: derive(second, NO_PLAN_GEOMETRY) }
}

function withGroundElevation(project: Project, elevation: number): Project {
  const floors = project.floors.map(
    (floor): Floor => (floor.id === 'ground' ? { ...floor, elevation } : floor),
  )
  return { ...project, floors }
}

describe('reusing the roof nodes of joined roof bodies', () => {
  it('keeps the nodes of main and the gable when only the far roof changes pitch', () => {
    const project = threeBodies()
    const { before, after } = derivedTwice(project, withRoofSteeper(project, 'roof-far'))
    expect(byId(after, 'roof-sample')).toBe(byId(before, 'roof-sample'))
    expect(byId(after, 'roof-gable')).toBe(byId(before, 'roof-gable'))
  })

  it('gives new nodes to the gable and to main when the gable changes pitch', () => {
    const project = threeBodies()
    const { before, after } = derivedTwice(project, withRoofSteeper(project, 'roof-gable'))
    expect(byId(after, 'roof-gable')).not.toBe(byId(before, 'roof-gable'))
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })

  it('keeps the far roof node when the gable changes pitch', () => {
    const project = threeBodies()
    const { before, after } = derivedTwice(project, withRoofSteeper(project, 'roof-gable'))
    expect(byId(after, 'roof-far')).toBe(byId(before, 'roof-far'))
  })

  it('gives a new node to main when the floor of an overlapping body changes elevation', () => {
    const project = projectOf(twoStory())
    const lowered = withGroundElevation(project, LOWERED_ELEVATION_MM)
    const { before, after } = derivedTwice(project, lowered)
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })

  it('returns the same array when nothing changed', () => {
    const project = threeBodies()
    const derive = roofKind.createNodeDeriver()
    expect(derive(project, NO_PLAN_GEOMETRY)).toBe(derive(project, NO_PLAN_GEOMETRY))
  })
})
