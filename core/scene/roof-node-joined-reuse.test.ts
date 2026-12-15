import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Porch, PorchRoof } from '../model/porch'
import type { Floor, Project } from '../model/types'
import {
  crossGableRoof,
  joinedSamplePorch,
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
const PORCH_OVERHANG_MM = 300
const SHALLOWER_PITCH = 0.2
const TALLER_CEILING_MM = 3200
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

function farRoof(offset = FAR_OFFSET_MM): Roof {
  const corner = (x: number, y: number) => ({
    point: { x: offset + x, y },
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

function withoutPlateHeight(roof: Roof): Roof {
  const cleared: Roof = { ...roof }
  delete cleared.plateHeight
  return cleared
}

function shallowerPorchRoof(): PorchRoof {
  return { pitch: SHALLOWER_PITCH, overhang: PORCH_OVERHANG_MM }
}

function withPorchesOnFloor(project: Project, porches: Porch[]): Project {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('no floor')
  return { ...project, floors: [{ ...floor, porches }, ...project.floors.slice(1)] }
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

  it('gives new nodes to main and the wing when the floor order changes', () => {
    const project = projectOf(twoStory())
    const reordered = { ...project, floors: [...project.floors].reverse() }
    const { before, after } = derivedTwice(project, reordered)
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
    expect(byId(after, 'roof-wing')).not.toBe(byId(before, 'roof-wing'))
  })

  it('gives a new node to main when an overlapping porch changes', () => {
    const project = projectOf(oneStory([mainRoof()], [joinedSamplePorch()]))
    const changed = withPorchesOnFloor(project, [joinedSamplePorch({ roof: shallowerPorchRoof() })])
    const { before, after } = derivedTwice(project, changed)
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })

  it('gives a new node to main when a porch sharing the id of main changes', () => {
    const porch = joinedSamplePorch({ id: 'roof-sample' })
    const project = projectOf(oneStory([mainRoof()], [porch]))
    const changed = withPorchesOnFloor(project, [{ ...porch, roof: shallowerPorchRoof() }])
    const { before, after } = derivedTwice(project, changed)
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })

  it('gives a new node to main when the far roof moves onto it', () => {
    const project = threeBodies()
    const [floor] = project.floors
    if (floor === undefined) throw new Error('no floor')
    const roofs = (floor.roofs ?? []).map((roof) => (roof.id === 'roof-far' ? farRoof(0) : roof))
    const moved = { ...project, floors: [{ ...floor, roofs }] }
    const { before, after } = derivedTwice(project, moved)
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })

  it('gives a new node to main when the ceiling height of the wing floor changes', () => {
    const sample = projectOf(twoStory())
    const project = {
      ...sample,
      floors: sample.floors.map(
        (floor): Floor =>
          floor.id === 'ground'
            ? { ...floor, roofs: (floor.roofs ?? []).map(withoutPlateHeight) }
            : floor,
      ),
    }
    const floors = project.floors.map(
      (floor): Floor =>
        floor.id === 'ground' ? { ...floor, defaultCeilingHeight: TALLER_CEILING_MM } : floor,
    )
    const { before, after } = derivedTwice(project, { ...project, floors })
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })
})
