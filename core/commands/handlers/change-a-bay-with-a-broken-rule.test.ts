import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { checkBaySize } from '../../bay/bay-rules'
import { SAMPLE_GLAZING, sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createFloor, createWall } from '../../model/factories'
import type { Opening, Project, Wall } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { addBay, moveBay, setBay, setBayType, type BayChanges } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  HOST_WALL_ID,
  bayDispatcher,
  doorOnHostWall,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const BASEMENT_DEPTH_MM = 3000

interface BayPlace {
  bay?: Bay
  walls?: Wall[]
  openings?: Opening[]
}

function projectOf({ bay = sampleBay(), walls, openings = [] }: BayPlace): Project {
  const project = projectWithBays({ ground: [bay], openings })
  const [ground, ...others] = project.floors
  if (ground === undefined) throw new Error('The project has a ground floor')
  // A floor below the ground floor, kept last so the ground floor stays first, lets the ground
  // floor take a bay on brackets: an oriel is refused on the lowest floor only.
  const basement = createFloor('Basement', { id: 'floor-basement', elevation: -BASEMENT_DEPTH_MM })
  return { ...project, floors: [{ ...ground, walls: walls ?? ground.walls }, ...others, basement] }
}

function hostWall(lengthMm: number): Wall {
  return createWall({ x: 0, y: 0 }, { x: lengthMm, y: 0 }, { id: HOST_WALL_ID })
}

/** A wall drawn later that meets the host wall in the middle of the sample bay. */
const WALL_INTO_THE_BAY = createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }, { id: 'partition' })

/** The sample bay stands from 2800 to 5200, and these walls broke its place after it was set. */
const BROKEN_PLACES: [string, BayPlace][] = [
  ['that another wall meets', { walls: [hostWall(8000), WALL_INTO_THE_BAY] }],
  ['whose wall became too short for its place', { walls: [hostWall(5000)] }],
  ['whose wall became shorter than the bay', { walls: [hostWall(2000)] }],
  ['that an opening overlaps', { openings: [doorOnHostWall(5000, 900)] }],
]

function bayAfter(place: BayPlace, command: ProjectCommand): Bay | undefined {
  const project = projectOf(place)
  bayDispatcher(project).dispatch(command)
  return groundBays(project)?.[0]
}

function change(changes: BayChanges): ProjectCommand {
  return setBay(GROUND_FLOOR_ID, 'bay-1', changes)
}

function expectRefused(place: BayPlace, command: ProjectCommand, cause: string): void {
  const project = projectOf(place)
  const before = structuredClone(project)

  expectMessage(refusalOf(bayDispatcher(project), command), cause)
  expect(project).toEqual(before)
}

describe.each(BROKEN_PLACES)('a bay %s', (_, place) => {
  it.each<BayChanges>([
    { support: 'bracket' },
    { headHeight: 2200 },
    { wallThickness: 100 },
    { glazing: { ...SAMPLE_GLAZING, height: 1800 } },
    { side: 'negative' },
    { depth: 500 },
    { sideAngle: 60 },
    { width: 2300 },
  ])('can still be changed to %o', (changes) => {
    expect(bayAfter(place, change(changes))).toEqual({ ...sampleBay(), ...changes })
  })

  it('can still be given another type', () => {
    expect(bayAfter(place, setBayType(GROUND_FLOOR_ID, 'bay-1', 'box-bay'))?.type).toBe('box-bay')
  })

  it('is still refused a change that breaks a size rule', () => {
    expectRefused(place, change({ depth: 100 }), BAY_MESSAGES.depthTooSmall)
  })
})

describe('a bay that takes more of its wall', () => {
  it.each([
    ['another wall meets it', BROKEN_PLACES[0]![1], BAY_MESSAGES.acrossAJunction],
    ['an opening overlaps it', BROKEN_PLACES[3]![1], BAY_MESSAGES.acrossAnOpening],
  ])('is refused when %s already', (_, place, cause) => {
    expectRefused(place, change({ width: 2600 }), cause)
  })

  it('is refused when it would reach a wall that meets its wall beside it', () => {
    const partition = createWall({ x: 5250, y: 0 }, { x: 5250, y: 3000 }, { id: 'partition' })
    const place = { walls: [hostWall(8000), partition] }

    expectRefused(place, change({ width: 2600 }), BAY_MESSAGES.acrossAJunction)
  })
})

describe('a bay that breaks a size rule', () => {
  // A later build may know this type. This build reads no side angle for it.
  const unknownType = sampleBay({ type: 'later-window' })
  delete unknownType.sideAngle
  // Its front is 2400 - 2 x 1100 = 200 long, and the least is 300.
  const shortFront = sampleBay({ depth: 1100 })
  const narrow = sampleBay({ width: 500, depth: 150, sideAngle: 80 })

  it('of a type that this build does not know can be put on brackets', () => {
    expect(bayAfter({ bay: unknownType }, change({ support: 'bracket' }))?.support).toBe('bracket')
  })

  it('can be changed in a way that does not touch the rule', () => {
    expect(bayAfter({ bay: shortFront }, change({ support: 'bracket' }))?.support).toBe('bracket')
    expect(bayAfter({ bay: narrow }, change({ depth: 160 }))?.depth).toBe(160)
  })

  it('can be changed toward what the rule asks for', () => {
    expect(bayAfter({ bay: shortFront }, change({ depth: 1080 }))?.depth).toBe(1080)
    expect(bayAfter({ bay: narrow }, change({ width: 550 }))?.width).toBe(550)
  })

  it('with two depths and crossed sides can be changed so that the sides overlap less', () => {
    // The sides take 600 + 1000 of a width of 1500, and then 550 + 1000.
    const crossed = sampleBay({ width: 1500, endDepth: 1000 })

    expect(bayAfter({ bay: crossed }, change({ depth: 550 }))?.depth).toBe(550)
  })

  it('is refused a change that breaks the rule further', () => {
    expectRefused({ bay: shortFront }, change({ depth: 1150 }), BAY_MESSAGES.frontTooShort)
    expectRefused({ bay: narrow }, change({ width: 450 }), BAY_MESSAGES.widthTooSmall)
  })

  it('is refused a change that breaks another rule, and is told that rule', () => {
    expectRefused({ bay: narrow }, change({ depth: 100 }), BAY_MESSAGES.depthTooSmall)
  })
})

describe('a bay that is created', () => {
  // With no window on a facet, only the size rule under test can be at fault.
  const bare = (bay: Bay): Bay => ({ ...bay, facets: [] })
  // The sample bay stands from 2800 to 5200, so a wall 5000 long leaves it past 5000 - 150.
  const shortWall = [hostWall(5000)]

  const REFUSED_CREATES: { label: string; bay: Bay; cause: string; walls?: Wall[] }[] = [
    {
      label: 'narrower than 600',
      bay: bare(sampleBoxBay({ width: 599, depth: 150 })),
      cause: BAY_MESSAGES.widthTooSmall,
    },
    {
      label: 'shallower than 150',
      bay: bare(sampleBoxBay({ depth: 149 })),
      cause: BAY_MESSAGES.depthTooSmall,
    },
    {
      label: 'with a side angle below 15 at the start',
      bay: bare(sampleBay({ depth: 150, sideAngle: 14 })),
      cause: BAY_MESSAGES.sideAngleOutOfRange,
    },
    {
      label: 'with a side angle above 89 at the end',
      bay: bare(sampleBay({ depth: 150, endSideAngle: 95 })),
      cause: BAY_MESSAGES.sideAngleOutOfRange,
    },
    {
      // The front is 2400 - 2 x 1100 = 200 long, and the least is 300.
      label: 'with a front shorter than 300',
      bay: bare(sampleBay({ depth: 1100 })),
      cause: BAY_MESSAGES.frontTooShort,
    },
    {
      label: 'that does not lie on a wall too short for it',
      bay: bare(sampleBay()),
      cause: BAY_MESSAGES.notOnTheWall,
      walls: shortWall,
    },
    {
      label: 'that comes closer than a wall thickness to the end of its wall',
      bay: bare(sampleBay({ position: 7900 })),
      cause: BAY_MESSAGES.notOnTheWall,
    },
    {
      label: 'on a wall that is not on the floor',
      bay: bare(sampleBay({ hostWallId: 'wall-missing' })),
      cause: BAY_MESSAGES.hostWallMissing,
    },
  ]

  it.each(REFUSED_CREATES)('$label is refused with its message', ({ bay, cause, walls }) => {
    const project = projectWithBays()
    const [ground, ...others] = project.floors
    if (ground === undefined) throw new Error('The project has a ground floor')
    project.floors = [{ ...ground, walls: walls ?? ground.walls }, ...others]
    const before = structuredClone(project)

    expectMessage(refusalOf(bayDispatcher(project), addBay(GROUND_FLOOR_ID, bay)), cause)

    expect(project).toEqual(before)
  })
})

describe('a bay that is given another type', () => {
  it.each(BROKEN_PLACES)(
    'on a bay %s is refused when its new form breaks a size rule',
    (_, place) => {
      // A box bay 1800 wide and 900 deep has no room for the front of a canted bay: 1800 - 2 x 900 = 0.
      const bay = sampleBoxBay({ depth: 900 })

      expectRefused(
        { ...place, bay },
        setBayType(GROUND_FLOOR_ID, 'bay-1', 'canted-bay'),
        BAY_MESSAGES.frontTooShort,
      )
    },
  )
})

describe('a bay that is moved', () => {
  it('can be moved to where it fits after its wall became too short for its place', () => {
    const moved = bayAfter({ walls: [hostWall(5000)] }, moveBay(GROUND_FLOOR_ID, 'bay-1', 2500))

    expect(moved?.position).toBe(2500)
  })

  it('is refused a move onto an opening, with the message of that rule', () => {
    const place = { openings: [doorOnHostWall(1500, 900)] }

    expectRefused(place, moveBay(GROUND_FLOOR_ID, 'bay-1', 2400), BAY_MESSAGES.acrossAnOpening)
  })
})

describe('the size check of a bay on its wall', () => {
  it('finds no fault in a bay that keeps every size rule and lies on its wall', () => {
    expect(checkBaySize(sampleBay(), hostWall(8000))).toBeUndefined()
  })

  it('tells the size rule that a bay breaks', () => {
    expect(checkBaySize(sampleBay({ depth: 100 }), hostWall(8000))).toBe(BAY_MESSAGES.depthTooSmall)
  })

  it('tells that a bay wider than its wall does not lie on it', () => {
    expect(checkBaySize(sampleBay(), hostWall(2000))).toBe(BAY_MESSAGES.notOnTheWall)
  })
})
