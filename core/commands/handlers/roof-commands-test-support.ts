import { createEmptyProject, createFloor } from '../../model/factories'
import type { Project } from '../../model/types'
import type { Roof } from '../../model/roof'
import { createRoof } from '../../roof/create-roof'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import { registerRoofCommands } from './roof-command-handlers'

export const GROUND_FLOOR_ID = 'floor-ground'
export const UPPER_FLOOR_ID = 'floor-upper'

const BOX_WIDTH_MM = 10_000
const BOX_DEPTH_MM = 6000
const BOX_PITCH = 0.5
const BOX_OVERHANG_MM = 400

export interface BoxRoofOptions {
  /** Plan x of the west side. */
  westMm?: number
  /** Plan y of the south side. */
  southMm?: number
  overhang?: number
  pitch?: number
}

/** A 10 m by 6 m roof, all eaves, wound counterclockwise, with edge ids `<id>-south` and so on. */
export function boxRoof(id: string, options: BoxRoofOptions = {}): Roof {
  const west = options.westMm ?? 0
  const south = options.southMm ?? 0
  const east = west + BOX_WIDTH_MM
  const north = south + BOX_DEPTH_MM
  return createRoof({
    id,
    edges: [
      { id: `${id}-south`, start: { x: west, y: south } },
      { id: `${id}-east`, start: { x: east, y: south } },
      { id: `${id}-north`, start: { x: east, y: north } },
      { id: `${id}-west`, start: { x: west, y: north } },
    ],
    pitch: options.pitch ?? BOX_PITCH,
    overhang: options.overhang ?? BOX_OVERHANG_MM,
  })
}

/** The same roof with its corners listed clockwise, which `checkedRoof` winds back. */
export function clockwiseBoxRoof(id: string): Roof {
  const roof = boxRoof(id)
  const [south, east, north, west] = roof.outline
  if (!south || !east || !north || !west) throw new Error('The box roof has four edges')
  return { ...roof, outline: [south, west, north, east] }
}

/** A project with an empty ground floor and an empty upper floor, and the given roofs on the ground floor. */
export function projectWithRoofs(groundRoofs: Roof[] = []): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const ground = createFloor('Ground', { id: GROUND_FLOOR_ID })
  project.floors = [
    groundRoofs.length > 0 ? { ...ground, roofs: groundRoofs } : ground,
    createFloor('Upper', { id: UPPER_FLOOR_ID }),
  ]
  return project
}

export function roofDispatcher(project: Project): Dispatcher<Project> {
  return new Dispatcher(project, registerRoofCommands(new CommandRegistry<Project>()))
}
