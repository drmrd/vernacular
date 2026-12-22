import { describe, expect, it } from 'vitest'
import { sampleBay } from '../bay/bay-test-support'
import {
  createChimney,
  createEmptyProject,
  createFloor,
  createStair,
  createWall,
} from '../model/factories'
import type { PorchEdge } from '../model/porch'
import type { Project } from '../model/types'
import { samplePorch } from '../porch/porch-samples-test-support'
import { moveBay } from './handlers/bay-commands'
import { setChimney } from './handlers/chimney-commands'
import {
  setPorchOutline,
  setPorchOutlineAndSteps,
  setPorchParameters,
  setPorchSteps,
} from './handlers/porch-commands'
import { renameFloor, setFloorCeilingHeight, setFloorElevation } from './handlers/project-commands'
import { setRoofOutline, setRoofParameters } from './handlers/roof-commands'
import { moveStair } from './handlers/stair-commands'
import { boxRoof } from './testing/box-roof'
import { projectDispatcher } from './testing/sample-results'
import type { ProjectCommand } from './project-command-map'

const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const DEPTH_MM = 2400
const THREE_STEPS = [0, 1, 2]

/** The sample porch rectangle `lengthMm` long, counterclockwise, with the edge ids of the sample. */
function porchOutlineOf(lengthMm: number): PorchEdge[] {
  return [
    { id: 'south', start: { x: 0, y: 0 }, kind: 'open' },
    { id: 'east', start: { x: lengthMm, y: 0 }, kind: 'open' },
    { id: 'north', start: { x: lengthMm, y: DEPTH_MM }, kind: 'attached' },
    { id: 'west', start: { x: 0, y: DEPTH_MM }, kind: 'open' },
  ]
}

/** An invented house of two floors with a roof, a porch, a bay, a stair, and a chimney stack. */
function cottage(): Project {
  const project = createEmptyProject({
    name: 'Cottage',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [
    {
      ...createFloor('Ground', {
        id: GROUND,
        walls: [createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })],
      }),
      roofs: [boxRoof('r1')],
      porches: [samplePorch()],
      bays: [sampleBay()],
    },
    createFloor('Upper', { id: UPPER }),
  ]
  project.chimneys = [createChimney({ id: 'c1', position: { x: 0, y: 0 }, baseFloorId: GROUND })]
  project.stairs = [
    createStair({
      id: 's1',
      position: { x: 0, y: 0 },
      connection: { fromFloorId: GROUND, toFloorId: UPPER },
    }),
  ]
  return project
}

const SCRUBS: { creator: string; command: (run: number) => ProjectCommand }[] = [
  { creator: 'moveStair', command: (run) => moveStair('s1', { x: 100 * (run + 1), y: 0 }) },
  { creator: 'moveBay', command: (run) => moveBay(GROUND, 'bay-1', 4100 + 100 * run) },
  {
    creator: 'setRoofOutline',
    command: (run) =>
      setRoofOutline(GROUND, 'r1', boxRoof('r1', { widthMm: 11_000 + 1000 * run }).outline),
  },
  {
    creator: 'setPorchOutline',
    command: (run) => setPorchOutline(GROUND, 'porch-sample', porchOutlineOf(7000 + 1000 * run)),
  },
  {
    creator: 'setPorchOutlineAndSteps',
    command: (run) =>
      setPorchOutlineAndSteps(GROUND, 'porch-sample', {
        outline: porchOutlineOf(7000 + 1000 * run),
        steps: samplePorch().steps,
      }),
  },
  {
    creator: 'setFloorCeilingHeight',
    command: (run) => setFloorCeilingHeight(GROUND, 2600 + 100 * run),
  },
  {
    creator: 'setRoofParameters',
    command: (run) =>
      setRoofParameters(GROUND, 'r1', { ...boxRoof('r1'), pitch: 0.3 + 0.1 * (run + 1) }),
  },
  {
    creator: 'setPorchParameters',
    command: (run) =>
      setPorchParameters(GROUND, 'porch-sample', {
        ...samplePorch(),
        deckDrop: samplePorch().deckDrop + 10 * (run + 1),
      }),
  },
  {
    creator: 'setPorchSteps',
    command: (run) =>
      setPorchSteps(
        GROUND,
        'porch-sample',
        samplePorch().steps.map((flight) => ({ ...flight, position: flight.position + 50 * run })),
      ),
  },
  { creator: 'renameFloor', command: (run) => renameFloor(GROUND, `Ground ${String(run)}`) },
  {
    creator: 'setChimney',
    command: (run) => setChimney('c1', { position: { x: 100 * (run + 1), y: 0 } }),
  },
  { creator: 'setFloorElevation', command: (run) => setFloorElevation(GROUND, 1000 * (run + 1)) },
]

describe('a command of a creator that merged into the one before it', () => {
  it.each(SCRUBS)('$creator holds no function', ({ command }) => {
    const members = Object.entries(command(0))
      .filter(([, member]) => typeof member === 'function')
      .map(([name]) => name)

    expect(members).toEqual([])
  })

  it.each(SCRUBS)(
    'is one undo step with the others of its run inside one transaction: $creator',
    ({ command }) => {
      const project = cottage()
      const start = structuredClone(project)
      const dispatcher = projectDispatcher(project)

      const outcome = dispatcher.transact(
        'Scrub',
        THREE_STEPS.map((run) => command(run)),
      )
      dispatcher.undo()

      expect(outcome.status).toBe('applied')
      expect(project).toEqual(start)
      expect(dispatcher.canUndo()).toBe(false)
    },
  )
})
