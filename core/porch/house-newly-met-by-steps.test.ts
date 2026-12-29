import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { EAST_STACK, WEST_STACK } from '../commands/handlers/porch-steps-beside-house-test-support'
import type { Bay } from '../model/bay'
import type { Porch } from '../model/porch'
import type { Chimney, Floor, Project, Wall } from '../model/types'
import {
  BESIDE,
  boxBay,
  flight,
  house,
  IN_FRONT,
  onGrade,
  porchOf,
  SIDE_STEPS,
  twoStories,
} from './flight-beside-house-test-support'
import { houseSolidNewlyMetBySteps } from './house-newly-met-by-steps'
import type { HouseSolid } from './house-solids'
import { clockwiseForm } from './porch-samples-test-support'

const PORCH = porchOf(BESIDE, [SIDE_STEPS])
const TWO_FLIGHTS = porchOf(BESIDE, [SIDE_STEPS, flight('west', 600, { id: 'west-steps' })])
const FRONT_STEPS = flight('south', 1000, { id: 'front-steps' })
const SECOND_PORCH: Porch = { ...porchOf(BESIDE, [flight('west', 600)]), id: 'second-porch' }
/** Its flight at 600 from the north end stands where `SIDE_STEPS` stand. */
const CLOCKWISE_PORCH = clockwiseForm(porchOf(BESIDE, [flight('east', 600)]))

interface Parts {
  bays?: Bay[]
  chimneys?: Chimney[]
  walls?: Wall[]
  porches?: Porch[]
}

/** The house with these parts, and on its ground floor the porch beside the bays unless said. */
function houseWith({ bays = [], chimneys = [], walls = [], porches = [PORCH] }: Parts = {}) {
  const ground = houseFloor(bays, { walls: [...houseWalls(), ...walls], porches })
  return { ...onGrade(houseProject(ground)), chimneys }
}

/** A free wall east of the porch that runs north and ends at this y. */
function fence(endY: number): Wall {
  return houseWall('fence', { x: 2600, y: -3000 }, { x: 2600, y: endY })
}

const FENCE_CLEAR = fence(-2500)
const FENCE_IN_THE_WAY = fence(-500)

/** Two stories with the porch on the upper one, so its steps pass the ground floor. */
function porchUpstairs(groundBays: Bay[]): Project {
  const project = twoStories(groundBays)
  const [ground, upper] = project.floors as [Floor, Floor]
  return { ...project, floors: [ground, { ...upper, porches: [PORCH] }] }
}

const BAY = southBay()
const BAYED = houseWith({ bays: [BAY] })
const THE_BAY = { kind: 'bay', id: BAY.id } as const
const THE_EAST_STACK = { kind: 'chimney', id: EAST_STACK.id } as const

interface Edit {
  label: string
  before: Project
  after: Project
}

type Meeting = Edit & { met: Pick<HouseSolid, 'kind' | 'id'> }

const NEW_MEETINGS: Meeting[] = [
  { label: 'a bay window is added', before: houseWith(), after: BAYED, met: THE_BAY },
  {
    label: 'a chimney is added',
    before: houseWith(),
    after: houseWith({ chimneys: [EAST_STACK] }),
    met: THE_EAST_STACK,
  },
  {
    label: 'the end of a wall moves into the steps',
    before: houseWith({ walls: [FENCE_CLEAR] }),
    after: houseWith({ walls: [FENCE_IN_THE_WAY] }),
    met: { kind: 'wall', id: 'fence' },
  },
  {
    label: 'the steps move along their edge into a bay window',
    before: houseWith({
      bays: [BAY],
      porches: [porchOf(BESIDE, [{ ...SIDE_STEPS, position: 1000 }])],
    }),
    after: BAYED,
    met: THE_BAY,
  },
  {
    label: 'a bay window is added on the floor below the porch',
    before: porchUpstairs([]),
    after: porchUpstairs([southBay({ position: 5000 })]),
    met: THE_BAY,
  },
  {
    label: 'one edit adds a chimney and a bay window',
    before: houseWith(),
    after: houseWith({ bays: [BAY], chimneys: [EAST_STACK] }),
    met: THE_BAY,
  },
  {
    label: 'one edit adds a wall and a chimney',
    before: houseWith(),
    after: houseWith({ walls: [FENCE_IN_THE_WAY], chimneys: [EAST_STACK] }),
    met: THE_EAST_STACK,
  },
  {
    label: 'a bay window is added beside a porch that is stored clockwise',
    before: houseWith({ porches: [CLOCKWISE_PORCH] }),
    after: houseWith({ bays: [BAY], porches: [CLOCKWISE_PORCH] }),
    met: THE_BAY,
  },
  {
    label: 'one edit adds a wall in the first flight and a chimney in the second',
    before: houseWith({ porches: [TWO_FLIGHTS] }),
    after: houseWith({
      walls: [FENCE_IN_THE_WAY],
      chimneys: [WEST_STACK],
      porches: [TWO_FLIGHTS],
    }),
    met: { kind: 'chimney', id: WEST_STACK.id },
  },
  {
    label: 'the grade goes down, so the steps reach out to a bay window',
    before: onGrade(BAYED, -200),
    after: BAYED,
    met: THE_BAY,
  },
]

const BESIDE_AN_OLD_MEETING: Meeting[] = [
  {
    label: 'a chimney where the steps already met a bay window',
    before: BAYED,
    after: houseWith({ bays: [BAY], chimneys: [EAST_STACK] }),
    met: THE_EAST_STACK,
  },
  {
    label: 'a bay window where the steps already met a chimney',
    before: houseWith({ chimneys: [EAST_STACK] }),
    after: houseWith({ bays: [BAY], chimneys: [EAST_STACK] }),
    met: THE_BAY,
  },
  {
    label: 'a second bay window in the same steps',
    before: houseWith({
      bays: [boxBay({ id: 'a', position: 4400, depth: 1500 })],
      porches: [porchOf(IN_FRONT, [flight('south', 3000)])],
    }),
    after: houseWith({
      bays: [
        boxBay({ id: 'a', position: 4400, depth: 1500 }),
        boxBay({ id: 'b', position: 2500, depth: 1500 }),
      ],
      porches: [porchOf(IN_FRONT, [flight('south', 3000)])],
    }),
    met: { kind: 'bay', id: 'b' },
  },
  {
    label: 'a chimney in the second flight of a porch',
    before: houseWith({ chimneys: [EAST_STACK], porches: [TWO_FLIGHTS] }),
    after: houseWith({ chimneys: [EAST_STACK, WEST_STACK], porches: [TWO_FLIGHTS] }),
    met: { kind: 'chimney', id: WEST_STACK.id },
  },
  {
    label: 'a chimney that moves from one flight to the other',
    before: houseWith({ chimneys: [EAST_STACK], porches: [TWO_FLIGHTS] }),
    after: houseWith({
      chimneys: [{ ...EAST_STACK, position: WEST_STACK.position }],
      porches: [TWO_FLIGHTS],
    }),
    met: THE_EAST_STACK,
  },
]

const NOTHING_NEW: Edit[] = [
  {
    label: 'a bay window that the steps meet grows',
    before: BAYED,
    after: houseWith({ bays: [southBay({ width: 2600 })] }),
  },
  { label: 'the project is only copied', before: BAYED, after: structuredClone(BAYED) },
  { label: 'the bay window is taken away', before: BAYED, after: houseWith() },
  {
    label: 'the porch and its steps are new beside a bay window',
    before: houseWith({ bays: [BAY], porches: [] }),
    after: BAYED,
  },
  {
    label: 'the flight in the way is new on a porch that had other steps',
    before: houseWith({ bays: [BAY], porches: [porchOf(BESIDE, [FRONT_STEPS])] }),
    after: houseWith({ bays: [BAY], porches: [porchOf(BESIDE, [FRONT_STEPS, SIDE_STEPS])] }),
  },
  {
    label: 'a new porch has a flight with the id of a standing one',
    before: houseWith({ chimneys: [WEST_STACK] }),
    after: houseWith({ chimneys: [WEST_STACK], porches: [PORCH, SECOND_PORCH] }),
  },
  { label: 'no floor has a porch', before: house(), after: house([BAY]) },
  {
    label: 'the porch has no steps',
    before: houseWith({ porches: [porchOf(BESIDE)] }),
    after: houseWith({ bays: [BAY], porches: [porchOf(BESIDE)] }),
  },
]

describe('the part of the house that standing porch steps newly run into', () => {
  it.each(NEW_MEETINGS)('is named when $label', ({ before, after, met }) => {
    expect(houseSolidNewlyMetBySteps(before, after)).toMatchObject(met)
  })

  it.each(BESIDE_AN_OLD_MEETING)('is named for $label', ({ before, after, met }) => {
    expect(houseSolidNewlyMetBySteps(before, after)).toMatchObject(met)
  })

  it.each(NOTHING_NEW)('is nothing when $label', ({ before, after }) => {
    expect(houseSolidNewlyMetBySteps(before, after)).toBeUndefined()
  })

  it('is found without a change to either project', () => {
    const before = houseWith()
    const after = houseWith({ bays: [BAY] })
    const kept = structuredClone({ before, after })

    houseSolidNewlyMetBySteps(before, after)

    expect({ before, after }).toEqual(kept)
  })
})
