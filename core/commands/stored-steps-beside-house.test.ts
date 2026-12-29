import { describe, expect, it } from 'vitest'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { decodeDocument } from '../format/codec/decode-document'
import { encodeDocument } from '../format/codec/encode-document'
import type { PorchSteps } from '../model/porch'
import { ruleBreaksOf } from '../model/rule-breaks-of'
import type { Project } from '../model/types'
import { solidMetByFlight } from '../porch/flight-beside-house'
import {
  BESIDE,
  contextOf,
  flight,
  house,
  onGrade,
  porchOf,
  type PorchSides,
} from '../porch/flight-beside-house-test-support'
import type { HouseSolid } from '../porch/house-solids'
import { stepsFittedTo } from '../porch/porch-steps-fit'
import { isPorchSceneNode } from '../scene/porch-scene-node'
import { deriveSceneGraph } from '../scene/scene-graph'
import type { CommandOf } from './command'
import { addBay, moveBay, setBay } from './handlers/bay-commands'
import { addChimney, setChimney } from './handlers/chimney-commands'
import {
  addPorch,
  setPorchOutline,
  setPorchOutlineAndSteps,
  setPorchParameters,
} from './handlers/porch-commands'
import {
  besideTheBay,
  EAST_STACK,
  porchOnGround,
  withPorch,
} from './handlers/porch-steps-beside-house-test-support'
import { setSiteGradeElevation } from './handlers/site-commands'
import { moveWallEndpoint } from './handlers/wall-commands'
import type { ProjectCommandMap } from './project-command-map'
import { projectDispatcher } from './testing/sample-results'

/** Where a flight on the east edge of the porch runs into what stands beside it. */
const PLACE_MM = 1400
const GRADE_MM = -900
/** A grade at which the flight has one tread and ends short of the bay. */
const HIGH_GRADE_MM = -300
/** A deck so low that the flight has one tread and ends short of the bay. */
const LOW_DECK_DROP_MM = 600
const DECK_DROP_MM = 50
/** Far enough east along the wall that the flight ends short of a bay there. */
const CLEAR_BAY_MM = 4600
/** A porch whose east edge is so far west that its flight ends short of the bay. */
const SHORT_OF_THE_BAY: PorchSides = [0, 1000, -2075, -75]
/** The same as `BESIDE` with its south side drawn in, so the east edge is 1700 long. */
const SHALLOWER: PorchSides = [0, 2000, -1775, -75]
/** The place of a flight 1200 wide at the house end of an edge 1700 long. */
const FITTED_PLACE_MM = 1100

const eastSteps = () => flight('east', PLACE_MM)
const bayMet = { kind: 'bay', id: southBay().id } as const
const stackMet = { kind: 'chimney', id: EAST_STACK.id } as const

const porchWithEastSteps = (sides = BESIDE, deckDrop = DECK_DROP_MM) =>
  porchOf(sides, [eastSteps()], deckDrop)

/** A wall that stands alone beyond the porch until its north end is moved. */
function houseWithFence(): Project {
  const fence = houseWall('fence', { x: 2600, y: -3000 }, { x: 2600, y: -2500 })
  const floor = houseFloor([], { walls: [...houseWalls(), fence] })
  return onGrade(houseProject(floor), GRADE_MM)
}

interface Edit {
  edit: string
  /** The house and the porch, with the flight clear of the house. */
  project: Project
  command: CommandOf<ProjectCommandMap>
  stored: PorchSteps
  met: Pick<HouseSolid, 'kind' | 'id'>
}

/** An edit of anything but the porch, with the flight kept as it was. */
function houseEdit(edit: string, project: Project, command: CommandOf<ProjectCommandMap>): Edit {
  const withSteps = withPorch(project, porchWithEastSteps())
  return { edit, project: withSteps, command, stored: eastSteps(), met: bayMet }
}

const BAY_EDITS: Edit[] = [
  houseEdit('a bay is added', house(), addBay(HOUSE_FLOOR_ID, southBay())),
  houseEdit(
    'a bay is widened',
    house([southBay({ position: CLEAR_BAY_MM })]),
    setBay(HOUSE_FLOOR_ID, bayMet.id, { width: 3200 }),
  ),
  houseEdit(
    'a bay is moved',
    house([southBay({ position: CLEAR_BAY_MM })]),
    moveBay(HOUSE_FLOOR_ID, bayMet.id, southBay().position),
  ),
  houseEdit(
    'a bay on brackets is set on the ground',
    house([southBay({ support: 'bracket' })]),
    setBay(HOUSE_FLOOR_ID, bayMet.id, { support: null }),
  ),
]

const OTHER_HOUSE_EDITS: Edit[] = [
  {
    ...houseEdit(
      'a wall end is moved',
      houseWithFence(),
      moveWallEndpoint(HOUSE_FLOOR_ID, 'fence', 'end', { x: 2600, y: -500 }),
    ),
    met: { kind: 'wall', id: 'fence' },
  },
  {
    ...houseEdit('a chimney is added', house(), addChimney(structuredClone(EAST_STACK))),
    met: stackMet,
  },
  {
    ...houseEdit(
      'a chimney is moved',
      { ...house(), chimneys: [{ ...EAST_STACK, position: { x: 6000, y: -380 } }] },
      setChimney(EAST_STACK.id, { position: { ...EAST_STACK.position } }),
    ),
    met: stackMet,
  },
  houseEdit(
    'the grade is lowered',
    house([southBay()], HIGH_GRADE_MM),
    setSiteGradeElevation(GRADE_MM),
  ),
]

const PORCH_EDITS: Edit[] = [
  {
    edit: 'the deck drop is made smaller, which lengthens the run',
    project: withPorch(house([southBay()]), porchWithEastSteps(BESIDE, LOW_DECK_DROP_MM)),
    command: setPorchParameters(HOUSE_FLOOR_ID, 'porch', porchWithEastSteps()),
    stored: eastSteps(),
    met: bayMet,
  },
  {
    edit: 'the porch gets a new outline',
    project: withPorch(house([southBay()]), porchWithEastSteps(SHORT_OF_THE_BAY)),
    command: setPorchOutline(HOUSE_FLOOR_ID, 'porch', porchOf(BESIDE).outline),
    stored: eastSteps(),
    met: bayMet,
  },
  {
    edit: 'the porch gets a new outline with its steps fitted to it',
    project: withPorch(house([southBay()]), porchWithEastSteps(SHORT_OF_THE_BAY)),
    command: setPorchOutlineAndSteps(HOUSE_FLOOR_ID, 'porch', {
      outline: porchOf(SHALLOWER).outline,
      steps: stepsFittedTo(porchWithEastSteps(SHORT_OF_THE_BAY), porchOf(SHALLOWER).outline),
    }),
    stored: flight('east', FITTED_PLACE_MM),
    met: bayMet,
  },
  {
    edit: 'a porch is added with its steps in the way',
    project: house([southBay()]),
    command: addPorch(HOUSE_FLOOR_ID, porchWithEastSteps()),
    stored: eastSteps(),
    met: bayMet,
  },
]

/** The solid that the first flight of the porch meets; undefined with no porch. */
function solidMetIn(project: Project): HouseSolid | undefined {
  const porch = project.floors[0]?.porches?.[0]
  const steps = porch?.steps[0]
  return porch && steps && solidMetByFlight(porch, steps, contextOf(project))
}

describe('porch steps that a later edit brings together with the house', () => {
  it.each([...BAY_EDITS, ...OTHER_HOUSE_EDITS, ...PORCH_EDITS])(
    'stay where they are when $edit, and one undo takes the edit back',
    ({ project, command, stored, met }) => {
      const before = structuredClone(project)
      expect(solidMetIn(project)).toBeUndefined()
      const dispatcher = projectDispatcher(project)

      expect(dispatcher.dispatch(command).status).toBe('applied')

      expect(porchOnGround(project).steps).toStrictEqual([stored])
      expect(solidMetIn(project)).toMatchObject(met)
      dispatcher.undo()
      expect(project).toStrictEqual(before)
    },
  )
})

describe('a project stored with porch steps in the way of a bay window', () => {
  const stored = () => besideTheBay(eastSteps())

  it('is written and read back unchanged', () => {
    const project = stored()
    expect(solidMetIn(project)).toMatchObject(bayMet)

    const encoded = encodeDocument(project, undefined)
    const decoded = decodeDocument(encoded.bytes)

    expect(encoded.faults).toEqual([])
    // The writer stamps the schema revision, which a project made in memory does not carry.
    const meta = { ...project.meta, schemaRevision: expect.any(Number) as number }
    expect(decoded.ok && decoded.value.project).toStrictEqual({ ...project, meta })
  })

  it('breaks no rule', () => {
    expect(ruleBreaksOf(stored())).toEqual([])
  })

  it('draws the porch with the flight where it is stored', () => {
    const [porch] = (deriveSceneGraph(stored()).elements.porch ?? []).filter(isPorchSceneNode)

    expect(porch?.flights.map((drawn) => drawn.stepsId)).toEqual([eastSteps().id])
    const across = porch?.flights[0]?.treads.flatMap(({ corners }) => corners.map(({ y }) => y))
    // The east edge starts at y -2075, so 1200 of width around 1400 lies from -1275 to -75.
    expect(Math.min(...(across ?? []))).toBeCloseTo(-1275)
    expect(Math.max(...(across ?? []))).toBeCloseTo(-75)
  })
})
