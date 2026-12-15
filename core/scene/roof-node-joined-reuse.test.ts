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
  sampleFloor,
  twoStory,
  UPPER_FLOOR_ELEVATION_MM,
} from '../roof/joined-roof-samples-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'

const FAR_OFFSET_MM = 30_000
const FAR_SIDE_MM = 4000
const STEEPER_PITCH = 0.9
const LOWERED_ELEVATION_MM = -500
const PORCH_OVERHANG_MM = 300
const SHALLOWER_PITCH = 0.2
const SHALLOWER_DECK_DROP_MM = 300
const TALLER_CEILING_MM = 3200
const MOVED_CORNER_Y_MM = -1000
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

function withRoofReplaced(
  project: Project,
  roofId: string,
  replace: (roof: Roof) => Roof,
): Project {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('no floor')
  const roofs = (floor.roofs ?? []).map((roof) => (roof.id === roofId ? replace(roof) : roof))
  return { ...project, floors: [{ ...floor, roofs }, ...project.floors.slice(1)] }
}

function withRoofSteeper(project: Project, roofId: string): Project {
  return withRoofReplaced(project, roofId, steeper)
}

function withGroundFloor(project: Project, change: (floor: Floor) => Floor): Project {
  const floors = project.floors.map((floor) => (floor.id === 'ground' ? change(floor) : floor))
  return { ...project, floors }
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
  return withGroundFloor(project, (floor) => ({ ...floor, elevation }))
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

  it('keeps a roof node when an overlapping porch changes only its deck drop', () => {
    const porch = joinedSamplePorch()
    const project = projectOf(oneStory([mainRoof()], [porch]))
    const changed = withPorchesOnFloor(project, [{ ...porch, deckDrop: SHALLOWER_DECK_DROP_MM }])
    const { before, after } = derivedTwice(project, changed)
    expect(byId(after, 'roof-sample')).toBe(byId(before, 'roof-sample'))
  })

  it('rebuilds a roof node when an overlapping porch moves only one corner of its roof', () => {
    const porch = joinedSamplePorch()
    const project = projectOf(oneStory([mainRoof()], [porch]))
    const outline = porch.outline.map((edge, index) =>
      index === porch.outline.length - 1
        ? { ...edge, start: { ...edge.start, y: MOVED_CORNER_Y_MM } }
        : edge,
    )
    const changed = withPorchesOnFloor(project, [{ ...porch, outline }])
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
    const moved = withRoofReplaced(project, 'roof-far', () => farRoof(0))
    const { before, after } = derivedTwice(project, moved)
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })

  it('gives a new node to main when the ceiling height of the wing floor changes', () => {
    const project = withGroundFloor(projectOf(twoStory()), (floor) => ({
      ...floor,
      roofs: (floor.roofs ?? []).map(withoutPlateHeight),
    }))
    const taller = withGroundFloor(project, (floor) => ({
      ...floor,
      defaultCeilingHeight: TALLER_CEILING_MM,
    }))
    const { before, after } = derivedTwice(project, taller)
    expect(byId(after, 'roof-sample')).not.toBe(byId(before, 'roof-sample'))
  })

  it('keeps the nodes of main and the gable when the far roof is listed first', () => {
    const [main, gable, far] = [mainRoof(), crossGableRoof(), farRoof()]
    const project = projectOf(oneStory([main, gable, far]))
    const reordered = projectOf(oneStory([far, main, gable]))
    const { before, after } = derivedTwice(project, reordered)
    expect(byId(after, 'roof-sample')).toBe(byId(before, 'roof-sample'))
    expect(byId(after, 'roof-gable')).toBe(byId(before, 'roof-gable'))
  })
})

describe('reusing the roof node when the floor above changes', () => {
  const FLOOR_BELOW_MM = -3000
  const FLOOR_TOP_MM = 6000
  const ground = sampleFloor('ground', 0, { roofs: [mainRoof()] })
  const upper = sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM)
  const top = sampleFloor('top', FLOOR_TOP_MM)
  const below = sampleFloor('below', FLOOR_BELOW_MM)
  const sample = (nodes: readonly RoofSceneNode[]) => byId(nodes, 'roof-sample')

  it('gives a new node naming the floor above when one is added', () => {
    const { before, after } = derivedTwice(
      projectOf({ floors: [ground] }),
      projectOf({ floors: [ground, upper] }),
    )
    expect(sample(after)).not.toBe(sample(before))
    expect(sample(after).floorAboveId).toBe('upper')
  })

  it('gives a new node without a floor above when the floor above is removed', () => {
    const { before, after } = derivedTwice(
      projectOf({ floors: [ground, upper] }),
      projectOf({ floors: [ground] }),
    )
    expect(sample(after)).not.toBe(sample(before))
    expect(sample(after).floorAboveId).toBeUndefined()
  })

  it('keeps the node when a floor below or a floor not next above is renamed', () => {
    const project = projectOf({ floors: [ground, upper, top, below] })
    const renamed = projectOf({
      floors: [ground, upper, { ...top, name: 'Attic' }, { ...below, name: 'Cellar' }],
    })
    const { before, after } = derivedTwice(project, renamed)
    expect(sample(after)).toBe(sample(before))
  })
})
