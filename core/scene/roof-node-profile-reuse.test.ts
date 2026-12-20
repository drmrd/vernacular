import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject } from '../model/factories'
import type { Roof, RoofProfile } from '../model/roof'
import type { Project } from '../model/types'
import {
  joinedSamplePorch,
  oneStory,
  roofOfCorners,
} from '../roof/joined-roof-samples-test-support'
import {
  crossWingRoof,
  mansardRoof,
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_UPPER_PITCH,
} from '../roof/two-plane-roof-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import type { PorchSceneNode } from './porch-scene-node'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const FAR_OFFSET_MM = 30_000
const FAR_SIDE_MM = 4000
const LOWERED_BREAK_MM = 1200
const STEEPER_UPPER_PITCH = 1.5
const FLAT_UPPER_PITCH = 0
const NO_PLAN_GEOMETRY = { planGeometry: [] }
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

function profileOf(height: number, pitchAbove: number): RoofProfile {
  return { breaks: [{ height, pitchAbove }] }
}

function withMansardProfile(project: Project, profile: RoofProfile | undefined): Project {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('no floor')
  const roofs = (floor.roofs ?? []).map((roof) => {
    if (roof.id !== 'mansard') return roof
    const edited: Roof = { ...roof }
    delete edited.profile
    return profile === undefined ? edited : { ...edited, profile }
  })
  return { ...project, floors: [{ ...floor, roofs }, ...project.floors.slice(1)] }
}

function roofNode(nodes: readonly RoofSceneNode[], roofId: string): RoofSceneNode {
  const node = nodes.find((candidate) => candidate.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

function roofNodesTwice(first: Project, second: Project) {
  const derive = roofKind.createNodeDeriver()
  const before = derive(first, NO_PLAN_GEOMETRY)
  const after = derive(second, NO_PLAN_GEOMETRY)
  const fresh = roofKind.createNodeDeriver()(second, NO_PLAN_GEOMETRY)
  return { before, after, fresh }
}

const wingAndFar = projectOf(oneStory([mansardRoof(), crossWingRoof(), farRoof()]))

const profileEdits: ReadonlyArray<readonly [string, RoofProfile | undefined]> = [
  ['the break is lowered', profileOf(LOWERED_BREAK_MM, MANSARD_UPPER_PITCH)],
  [
    'the pitch above the break is steepened',
    profileOf(MANSARD_BREAK_HEIGHT_MM, STEEPER_UPPER_PITCH),
  ],
  ['the pitch above the break is flattened', profileOf(MANSARD_BREAK_HEIGHT_MM, FLAT_UPPER_PITCH)],
  ['the profile is removed', undefined],
]

describe.each(profileEdits)(
  'the roof node of a wing joined to a two-plane roof when %s',
  (_, edit) => {
    const edited = withMansardProfile(wingAndFar, edit)

    it('gets a new node for the wing', () => {
      const { before, after } = roofNodesTwice(wingAndFar, edited)
      expect(roofNode(after, 'cross-wing')).not.toBe(roofNode(before, 'cross-wing'))
    })

    it('gives the wing the node that a fresh derivation gives', () => {
      const { after, fresh } = roofNodesTwice(wingAndFar, edited)
      expect(roofNode(after, 'cross-wing')).toEqual(roofNode(fresh, 'cross-wing'))
    })

    it('keeps the node of the far roof', () => {
      const { before, after } = roofNodesTwice(wingAndFar, edited)
      expect(roofNode(after, 'roof-far')).toBe(roofNode(before, 'roof-far'))
    })
  },
)

describe('the roof node of a wing joined to a two-plane roof when the profile is replaced by an equal one', () => {
  it('keeps the node of the wing and of the far roof', () => {
    const equal = profileOf(MANSARD_BREAK_HEIGHT_MM, MANSARD_UPPER_PITCH)
    const { before, after } = roofNodesTwice(wingAndFar, withMansardProfile(wingAndFar, equal))
    expect(roofNode(after, 'cross-wing')).toBe(roofNode(before, 'cross-wing'))
    expect(roofNode(after, 'roof-far')).toBe(roofNode(before, 'roof-far'))
  })
})

function porchNodeOf(
  project: Project,
  derive = createSceneGraphDeriver(registry).derive,
): PorchSceneNode {
  const [node] = nodesOf(derive(project), porchKind)
  if (node === undefined) throw new Error('no porch node')
  return node
}

describe('the porch node of a porch joined to a two-plane roof', () => {
  const withPorch = projectOf(oneStory([mansardRoof(), farRoof()], [joinedSamplePorch()]))

  it.each(profileEdits)(
    'gives the porch the node that a fresh derivation gives when %s',
    (_, edit) => {
      const { derive } = createSceneGraphDeriver(registry)
      porchNodeOf(withPorch, derive)
      const edited = withMansardProfile(withPorch, edit)
      expect(porchNodeOf(edited, derive)).toEqual(porchNodeOf(edited))
    },
  )

  it('keeps the porch node when the profile is replaced by an equal one', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const before = porchNodeOf(withPorch, derive)
    const equal = profileOf(MANSARD_BREAK_HEIGHT_MM, MANSARD_UPPER_PITCH)
    expect(porchNodeOf(withMansardProfile(withPorch, equal), derive)).toBe(before)
  })
})

describe('the porch node of a porch whose roof runs on into the upper plane of a two-plane roof', () => {
  // At this plate height the porch roof meets the upper plane, 2000 in from the wall.
  const RUN_ON_PLATE_HEIGHT_MM = 4750
  const withPorch = projectOf(
    oneStory([mansardRoof()], [joinedSamplePorch({ plateHeight: RUN_ON_PLATE_HEIGHT_MM })]),
  )
  const edits = profileEdits.filter(([, edit]) => edit !== undefined)

  it.each(profileEdits)('gives the porch a new node when %s', (_, edit) => {
    const { derive } = createSceneGraphDeriver(registry)
    const before = porchNodeOf(withPorch, derive)
    const edited = withMansardProfile(withPorch, edit)

    const after = porchNodeOf(edited, derive)

    expect(after).not.toBe(before)
    expect(after).toEqual(porchNodeOf(edited))
  })

  it.each(edits)('draws a different porch roof when %s', (_, edit) => {
    const before = porchNodeOf(withPorch)
    expect(porchNodeOf(withMansardProfile(withPorch, edit)).roof).not.toEqual(before.roof)
  })

  it('keeps the porch node when the profile is replaced by an equal one', () => {
    const { derive } = createSceneGraphDeriver(registry)
    const before = porchNodeOf(withPorch, derive)
    const equal = profileOf(MANSARD_BREAK_HEIGHT_MM, MANSARD_UPPER_PITCH)
    expect(porchNodeOf(withMansardProfile(withPorch, equal), derive)).toBe(before)
  })
})
