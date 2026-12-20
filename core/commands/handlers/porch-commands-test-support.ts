import type { Porch, PorchEdge } from '../../model/porch'
import type { Project } from '../../model/types'
import type { Roof } from '../../model/roof'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createPorch } from '../../porch/create-porch'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { projectWithRoofs } from './roof-commands-test-support'
import { registerPorchCommands } from './porch-command-handlers'

export { GROUND_FLOOR_ID, UPPER_FLOOR_ID, refusalCause } from './roof-commands-test-support'

/** The beam depth of the placeholder sizes, so a test can name the bottom of the beam. */
const BEAM_DEPTH_MM = 200
const PORCH_LENGTH_MM = 6000
const PORCH_DEPTH_MM = 2400
const CLOCKWISE_DECK_DROP_MM = 450

export interface PorchesOnFloors {
  ground?: Porch[]
  upper?: Porch[]
  groundRoofs?: Roof[]
}

/** A project with a ground floor and an upper floor holding the given porches and roofs. */
export function projectWithPorches({
  ground = [],
  upper = [],
  groundRoofs = [],
}: PorchesOnFloors = {}): Project {
  const project = projectWithRoofs(groundRoofs)
  const [groundFloor, upperFloor] = project.floors
  if (!groundFloor || !upperFloor) throw new Error('The roof project has two floors')
  project.floors = [
    ground.length > 0 ? { ...groundFloor, porches: ground } : groundFloor,
    upper.length > 0 ? { ...upperFloor, porches: upper } : upperFloor,
  ]
  return project
}

export function porchDispatcher(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPorchCommands(registry)
  return new Dispatcher(project, registry)
}

export function groundPorches(project: Project): Porch[] | undefined {
  return project.floors[0]?.porches
}

/** The same rectangle as the sample, listed clockwise, which `checkedPorch` winds back. */
export function clockwisePorch(id: string): Porch {
  return createPorch({
    id,
    edges: [
      { id: 'south', start: { x: 0, y: 0 } },
      { id: 'west', start: { x: 0, y: PORCH_DEPTH_MM } },
      { id: 'north', start: { x: PORCH_LENGTH_MM, y: PORCH_DEPTH_MM }, kind: 'attached' },
      { id: 'east', start: { x: PORCH_LENGTH_MM, y: 0 } },
    ],
    deckDrop: CLOCKWISE_DECK_DROP_MM,
  })
}

/** The sample rectangle wound clockwise: the south edge starts at its east end. */
export function clockwiseSampleOutline(): PorchEdge[] {
  return [
    { id: 'west', start: { x: 0, y: 0 }, kind: 'open' },
    { id: 'north', start: { x: 0, y: PORCH_DEPTH_MM }, kind: 'attached' },
    { id: 'east', start: { x: PORCH_LENGTH_MM, y: PORCH_DEPTH_MM }, kind: 'open' },
    { id: 'south', start: { x: PORCH_LENGTH_MM, y: 0 }, kind: 'open' },
  ]
}

/** The sample porch with no `plateHeight`, so its plate is the wall height of the floor. */
export function porchOnWallHeight(overrides: Partial<Porch> = {}): Porch {
  const porch = samplePorch(overrides)
  delete porch.plateHeight
  return porch
}

/**
 * A porch on a plate `plateHeightMm` high with a pier `pierHeightMm` high. The deck is flush by
 * default so the pier top and the beam bottom are measured from one level.
 */
export function porchWithPier(plateHeightMm: number, pierHeightMm: number, deckDrop = 0): Porch {
  const sample = samplePorch()
  return samplePorch({
    deckDrop,
    plateHeight: plateHeightMm,
    supports: { ...(sample.supports as NonNullable<Porch['supports']>), pierHeight: pierHeightMm },
  })
}

/** The bottom of the beam under a plate `plateHeightMm` high. */
export function beamBottom(plateHeightMm: number): number {
  return plateHeightMm - BEAM_DEPTH_MM
}
