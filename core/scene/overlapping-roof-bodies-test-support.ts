import { createEmptyProject } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Point, Project } from '../model/types'
import {
  joinedSamplePorch,
  mainRoof,
  oneStory,
  roofOfCorners,
  sampleFloor,
  twoStory,
  wallHeightPorch,
} from '../roof/joined-roof-samples-test-support'
import {
  crossWingRoof,
  gambrelRoof,
  mansardRoof,
} from '../roof/two-plane-roof-samples-test-support'

const FAR_MM = 40_000
const WEST_BLOCK_WIDTH_MM = 10_000
const EAST_BLOCK_WIDTH_MM = 4000
const BLOCK_DEPTH_MM = 6000
const GAP_BELOW_TOLERANCE_MM = 0.0004
const GAP_ABOVE_TOLERANCE_MM = 0.005
const OVERHANG_MM = 600
const OVERHANG_OVERLAP_MM = 200
const GRID_COLUMNS = 3
const GRID_ROWS = 2

/** A building of the given floors, with the project around it left empty. */
export function projectOf(building: Pick<Project, 'floors'>): Project {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...empty, ...building }
}

/** The roof under a new id, shifted east by `shift.x` and north by `shift.y`. */
export function roofMoved(roof: Roof, id: string, shift: Point): Roof {
  return {
    ...roof,
    id,
    outline: roof.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + shift.x, y: edge.start.y + shift.y },
    })),
  }
}

export function porchMoved(porch: Porch, id: string, dx: number): Porch {
  return {
    ...porch,
    id,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + dx, y: edge.start.y },
    })),
  }
}

interface Block {
  id: string
  x: number
  width: number
  overhang: number
}

/** An all-eave rectangle of the sample pitch, from (x, 0) across `width` and `BLOCK_DEPTH_MM`. */
function blockRoof({ id, x, width, overhang }: Block): Roof {
  return roofOfCorners(
    id,
    [
      { point: { x, y: 0 }, kind: 'eave' },
      { point: { x: x + width, y: 0 }, kind: 'eave' },
      { point: { x: x + width, y: BLOCK_DEPTH_MM }, kind: 'eave' },
      { point: { x, y: BLOCK_DEPTH_MM }, kind: 'eave' },
    ],
    overhang,
  )
}

/** The ids of the roofs and porches that a roof or porch is joined with. */
export interface ExpectedJoin {
  id: string
  joinedWith: readonly string[]
}

export interface JoinScenario {
  name: string
  project: Project
  expected: readonly ExpectedJoin[]
}

const CHAIN_BLOCK_WIDTH_MM = 6000
const CHAIN_STEP_MM = 5000

/**
 * Three blocks in a row, each 6000 wide and 5000 east of the one before: roof-a on x from 0 to
 * 6000, roof-b from 5000 to 11000, roof-c from 10000 to 16000. Each overlaps the next by 1000, and
 * roof-c is 4000 east of the box of roof-a.
 */
export function chainProject(): Project {
  const block = (id: string, index: number) =>
    blockRoof({ id, x: index * CHAIN_STEP_MM, width: CHAIN_BLOCK_WIDTH_MM, overhang: 0 })
  return projectOf(oneStory([block('roof-a', 0), block('roof-b', 1), block('roof-c', 2)]))
}

function farRoof(): Roof {
  return roofMoved(mainRoof(), 'roof-far', { x: FAR_MM, y: 0 })
}

/**
 * Two roofs side by side on y from 0 to 6000, with `gap` between the ends of their eaves; a
 * negative gap is an overlap.
 */
function neighborsWithGap(gap: number, overhang = 0): Project {
  const west = blockRoof({ id: 'roof-west', x: 0, width: WEST_BLOCK_WIDTH_MM, overhang })
  const eastStart = WEST_BLOCK_WIDTH_MM + 2 * overhang + gap
  const east = blockRoof({ id: 'roof-east', x: eastStart, width: EAST_BLOCK_WIDTH_MM, overhang })
  return projectOf(oneStory([west, east]))
}

function separateRoofsOnAGrid(): Project {
  const roofs = Array.from({ length: GRID_COLUMNS * GRID_ROWS }, (_unused, index) =>
    roofMoved(mainRoof(), `roof-${index}`, {
      x: (index % GRID_COLUMNS) * FAR_MM,
      y: Math.floor(index / GRID_COLUMNS) * FAR_MM,
    }),
  )
  return projectOf(oneStory(roofs))
}

const BOTH_APART: readonly ExpectedJoin[] = [
  { id: 'roof-west', joinedWith: [] },
  { id: 'roof-east', joinedWith: [] },
]
const BOTH_JOINED: readonly ExpectedJoin[] = [
  { id: 'roof-west', joinedWith: ['roof-east'] },
  { id: 'roof-east', joinedWith: ['roof-west'] },
]

/** Projects with the bodies each of their roofs and porches must be joined with. */
export const JOIN_SCENARIOS: readonly JoinScenario[] = [
  {
    name: 'a chain of roofs: each joins its neighbor, and the ends do not join each other',
    project: chainProject(),
    expected: [
      { id: 'roof-a', joinedWith: ['roof-b'] },
      { id: 'roof-b', joinedWith: ['roof-a', 'roof-c'] },
      { id: 'roof-c', joinedWith: ['roof-b'] },
    ],
  },
  {
    name: 'two-plane roofs: only the cross wing that reaches the mansard joins it',
    project: projectOf(
      oneStory([
        mansardRoof(),
        crossWingRoof(),
        roofMoved(gambrelRoof(), 'gambrel-far', { x: FAR_MM, y: 0 }),
      ]),
    ),
    expected: [
      { id: 'mansard', joinedWith: ['cross-wing'] },
      { id: 'cross-wing', joinedWith: ['mansard'] },
      { id: 'gambrel-far', joinedWith: [] },
    ],
  },
  {
    name: 'a porch and a house roof that stand apart',
    project: projectOf(
      oneStory([mainRoof()], [porchMoved(joinedSamplePorch(), 'porch-far', FAR_MM)]),
    ),
    expected: [
      { id: 'roof-sample', joinedWith: [] },
      { id: 'porch-far', joinedWith: [] },
    ],
  },
  {
    name: 'a porch that runs on into the house roof, with a roof far away',
    project: projectOf(oneStory([mainRoof(), farRoof()], [wallHeightPorch()])),
    expected: [
      { id: 'roof-sample', joinedWith: ['porch-joined'] },
      { id: 'roof-far', joinedWith: [] },
      { id: 'porch-joined', joinedWith: ['roof-sample'] },
    ],
  },
  {
    name: 'a porch under the house eave, with a roof far away',
    project: projectOf(oneStory([mainRoof(), farRoof()], [joinedSamplePorch()])),
    expected: [
      { id: 'roof-sample', joinedWith: ['porch-joined'] },
      { id: 'roof-far', joinedWith: [] },
      { id: 'porch-joined', joinedWith: ['roof-sample'] },
    ],
  },
  {
    name: 'roofs that touch along an edge with no overlap',
    project: neighborsWithGap(0),
    expected: BOTH_JOINED,
  },
  {
    name: 'roofs a hair apart, more than the geometry tolerance',
    project: neighborsWithGap(GAP_ABOVE_TOLERANCE_MM),
    expected: BOTH_APART,
  },
  {
    name: 'roofs a hair apart under overhangs, more than the geometry tolerance',
    project: neighborsWithGap(GAP_ABOVE_TOLERANCE_MM, OVERHANG_MM),
    expected: BOTH_APART,
  },
  {
    name: 'roofs a hair apart under overhangs, less than the geometry tolerance',
    project: neighborsWithGap(GAP_BELOW_TOLERANCE_MM, OVERHANG_MM),
    expected: BOTH_JOINED,
  },
  {
    name: 'roofs whose overhangs overlap while their outlines do not',
    project: neighborsWithGap(-OVERHANG_OVERLAP_MM, OVERHANG_MM),
    expected: BOTH_JOINED,
  },
  {
    name: 'stacked floors: the roofs that reach the main roof above and no roof far away',
    project: projectOf({
      floors: [
        sampleFloor('ground', 0, { roofs: [...(twoStory().floors[0]?.roofs ?? []), farRoof()] }),
        ...twoStory().floors.slice(1),
      ],
    }),
    expected: [
      { id: 'roof-wing', joinedWith: ['roof-sample'] },
      { id: 'roof-bay', joinedWith: ['roof-sample'] },
      { id: 'roof-far', joinedWith: [] },
      { id: 'roof-sample', joinedWith: ['roof-wing', 'roof-bay'] },
    ],
  },
  {
    name: 'separate roofs on a grid',
    project: separateRoofsOnAGrid(),
    expected: Array.from({ length: GRID_COLUMNS * GRID_ROWS }, (_unused, index) => ({
      id: `roof-${index}`,
      joinedWith: [],
    })),
  },
]

/**
 * Roofs without overhangs a hair apart, below the geometry tolerance. Joined or not, their nodes
 * are the same, so only the nodes are pinned.
 */
export const HAIR_APART_WITHOUT_OVERHANGS: Project = neighborsWithGap(GAP_BELOW_TOLERANCE_MM)
