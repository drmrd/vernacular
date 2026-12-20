import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../model/factories'
import type { Roof, RoofProfile } from '../model/roof'
import type { Project } from '../model/types'
import { createRoof } from '../roof/create-roof'
import { joinedSamplePorch, oneStory } from '../roof/joined-roof-samples-test-support'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'

const NO_PLAN_GEOMETRY = { planGeometry: [] }
const HOUSE_LENGTH_MM = 8000
const HOUSE_WIDTH_MM = 5000
const PLATE_HEIGHT_MM = 3000
const LOWER_PITCH = 2
const SHALLOWER_PITCH = 0.4
const PORCH_PLATE_HEIGHT_MM = 4750
const FAR_NORTH_MM = 9000
const MANSARD_BREAK: RoofProfile = { breaks: [{ height: 2000, pitchAbove: 0.5 }] }
const LOWER_SHALLOWER_BREAK: RoofProfile = { breaks: [{ height: 1500, pitchAbove: 0.25 }] }

interface HouseShape {
  profile: RoofProfile | undefined
  pitch: number
}

/**
 * A house, gable ends east and west, whose south side the porch roof runs on into, and the annex
 * next to it of the same shape, which has no profile.
 */
function gableHouse(id: string, westX: number, shape: HouseShape): Roof {
  const { profile, pitch } = shape
  const eastX = westX + HOUSE_WIDTH_MM
  return createRoof({
    id,
    edges: [
      { id: 'south', start: { x: westX, y: 0 } },
      { id: 'east', start: { x: eastX, y: 0 }, kind: 'gable' },
      { id: 'north', start: { x: eastX, y: HOUSE_LENGTH_MM } },
      { id: 'west', start: { x: westX, y: HOUSE_LENGTH_MM }, kind: 'gable' },
    ],
    pitch,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: PLATE_HEIGHT_MM,
    ...(profile === undefined ? {} : { profile }),
  })
}

function house(profile: RoofProfile | undefined, pitch = LOWER_PITCH): Roof {
  return gableHouse('house', 0, { profile, pitch })
}

/** A small hipped wing on the annex, across the south wall, where the porch roof stands beside it. */
function wing(): Roof {
  return createRoof({
    id: 'wing',
    edges: [
      { id: 'south', start: { x: 5600, y: -600 } },
      { id: 'east', start: { x: 7600, y: -600 } },
      { id: 'north', start: { x: 7600, y: 1200 } },
      { id: 'west', start: { x: 5600, y: 1200 } },
    ],
    pitch: 1,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: 4300,
  })
}

/** An edit of the house leaves the stored annex, wing, and porch as they were, as in a project. */
const ANNEX = gableHouse('annex', HOUSE_WIDTH_MM, { profile: undefined, pitch: LOWER_PITCH })
const WING = wing()
const PORCH = joinedSamplePorch({ plateHeight: PORCH_PLATE_HEIGHT_MM })

/** The porch roof runs on into the house, so the house profile and pitch shape the porch roof. */
function projectOf(houseRoof: Roof): Project {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...empty, ...oneStory([houseRoof, ANNEX, WING], [PORCH]) }
}

function wingNode(nodes: readonly RoofSceneNode[]): RoofSceneNode {
  const node = nodes.find((candidate) => candidate.roofId === 'wing')
  if (node === undefined) throw new Error('no roof node wing')
  return node
}

function wingNodesTwice(first: Project, second: Project) {
  const derive = roofKind.createNodeDeriver()
  const before = wingNode(derive(first, NO_PLAN_GEOMETRY))
  const after = wingNode(derive(second, NO_PLAN_GEOMETRY))
  const fresh = wingNode(roofKind.createNodeDeriver()(second, NO_PLAN_GEOMETRY))
  return { before, after, fresh }
}

const houseEdits: ReadonlyArray<readonly [string, Project, Project]> = [
  [
    'the break of the house is lowered and flattened',
    projectOf(house(MANSARD_BREAK)),
    projectOf(house(LOWER_SHALLOWER_BREAK)),
  ],
  [
    'the pitch of a house with no break is flattened',
    projectOf(house(undefined)),
    projectOf(house(undefined, SHALLOWER_PITCH)),
  ],
]

describe.each(houseEdits)(
  'the roof node of a wing beside a porch roof that runs on into the house when %s',
  (_, original, edited) => {
    it('gets a new node for the wing', () => {
      const { before, after } = wingNodesTwice(original, edited)
      expect(after).not.toBe(before)
    })

    it('gives the wing the node that a fresh derivation gives', () => {
      const { after, fresh } = wingNodesTwice(original, edited)
      expect(after).toEqual(fresh)
    })
  },
)

describe('the roof node of a wing beside a porch roof when the house edit leaves the porch roof as it was', () => {
  it('keeps the node of the wing when the north end of the house moves out of reach of the porch roof', () => {
    const original = house(MANSARD_BREAK)
    const longer: Roof = {
      ...original,
      outline: original.outline.map((edge) =>
        edge.start.y === HOUSE_LENGTH_MM
          ? { ...edge, start: { ...edge.start, y: FAR_NORTH_MM } }
          : edge,
      ),
    }
    const { before, after } = wingNodesTwice(projectOf(original), projectOf(longer))
    expect(after).toBe(before)
  })
})
