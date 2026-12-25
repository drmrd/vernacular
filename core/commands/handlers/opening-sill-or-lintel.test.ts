import { describe, expect, it } from 'vitest'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { SillOrLintelSetting } from '../../model/opening-sill-and-lintel'
import type { Opening, Project } from '../../model/types'
import { MAX_LENGTH_MM } from '../../units/length-bounds'
import {
  SET_OPENING_SILL_OR_LINTEL,
  registerOpeningCommands,
  setOpeningSillOrLintel,
  type OpeningSillOrLintelChange,
} from './opening-commands'
import { refusalOf } from './roof-commands-test-support'

const FLOOR_ID = 'ground'
const HOST_WALL_ID = 'wall-1'
const WINDOW_ID = 'window-1'
const DOOR_ID = 'door-1'
const STONE_HEIGHT_MM = 150
const EARLIER_PROJECTION_MM = 45
const STONE_PROJECTION_MM = 45
const STONE_EXTENSION_MM = 60

const PARTS = ['sill', 'lintel'] as const
type Part = (typeof PARTS)[number]
type Size = 'height' | 'projection' | 'extension'

const OTHER_PART: Record<Part, Part> = { sill: 'lintel', lintel: 'sill' }

function houseWithAWindowAndADoor(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 6000, y: 0 }, { id: HOST_WALL_ID })
  const window = createOpening({
    id: WINDOW_ID,
    type: 'double-hung-window',
    hostWallId: HOST_WALL_ID,
    position: 3000,
  })
  const door = createOpening({
    id: DOOR_ID,
    type: 'single-swing-door',
    hostWallId: HOST_WALL_ID,
    position: 1000,
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID, walls: [wall] })]
  project.floors[0]!.openings = [window, door]
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerOpeningCommands(registry)
  return new Dispatcher(project, registry)
}

function openingNamed(project: Project, id: string): Opening {
  const opening = project.floors[0]?.openings.find((candidate) => candidate.id === id)
  if (!opening) throw new Error(`The house holds the opening ${id}`)
  return opening
}

function windowOf(project: Project): Opening {
  return openingNamed(project, WINDOW_ID)
}

function change(part: Part, value: SillOrLintelSetting | null): OpeningSillOrLintelChange {
  return { part, value }
}

function setOnTheWindow(part: Part, value: SillOrLintelSetting | null) {
  return setOpeningSillOrLintel(FLOOR_ID, WINDOW_ID, change(part, value))
}

describe.each(PARTS)('setOpeningSillOrLintel on the %s', (part) => {
  it('stores the stone on that part and leaves the other part absent', () => {
    const project = houseWithAWindowAndADoor()

    dispatcherFor(project).dispatch(
      setOnTheWindow(part, { kind: 'stone', height: STONE_HEIGHT_MM }),
    )

    expect(windowOf(project)[part]).toStrictEqual({ kind: 'stone', height: STONE_HEIGHT_MM })
    expect(OTHER_PART[part] in windowOf(project)).toBe(false)
  })

  it('stores all three sizes of the stone', () => {
    const project = houseWithAWindowAndADoor()
    const value = {
      kind: 'stone',
      height: STONE_HEIGHT_MM,
      projection: STONE_PROJECTION_MM,
      extension: STONE_EXTENSION_MM,
    } as const

    dispatcherFor(project).dispatch(setOnTheWindow(part, value))

    expect(windowOf(project)[part]).toStrictEqual(value)
  })

  it('replaces the stored setting, keeping no size of it and the other part as it was', () => {
    const project = houseWithAWindowAndADoor()
    windowOf(project)[part] = { kind: 'stone', projection: EARLIER_PROJECTION_MM }
    windowOf(project)[OTHER_PART[part]] = { kind: 'none' }

    dispatcherFor(project).dispatch(
      setOnTheWindow(part, { kind: 'stone', height: STONE_HEIGHT_MM }),
    )

    expect(windowOf(project)[part]).toStrictEqual({ kind: 'stone', height: STONE_HEIGHT_MM })
    expect(windowOf(project)[OTHER_PART[part]]).toStrictEqual({ kind: 'none' })
  })

  it('stores that the opening has no such part', () => {
    const project = houseWithAWindowAndADoor()

    dispatcherFor(project).dispatch(setOnTheWindow(part, { kind: 'none' }))

    expect(windowOf(project)[part]).toStrictEqual({ kind: 'none' })
  })

  it('removes the setting when given null, so the part follows the cladding again', () => {
    const project = houseWithAWindowAndADoor()
    windowOf(project)[part] = { kind: 'none' }

    dispatcherFor(project).dispatch(setOnTheWindow(part, null))

    expect(part in windowOf(project)).toBe(false)
  })

  it('stores no key for a size that is undefined', () => {
    const project = houseWithAWindowAndADoor()
    const value = {
      kind: 'stone',
      height: undefined,
      projection: undefined,
      extension: undefined,
    } as unknown as SillOrLintelSetting

    dispatcherFor(project).dispatch(setOnTheWindow(part, value))

    expect(windowOf(project)[part]).toStrictEqual({ kind: 'stone' })
  })

  it('stores a stone that does not run past the jambs', () => {
    const project = houseWithAWindowAndADoor()

    dispatcherFor(project).dispatch(setOnTheWindow(part, { kind: 'stone', extension: 0 }))

    expect(windowOf(project)[part]).toStrictEqual({ kind: 'stone', extension: 0 })
  })
})

describe('the command that sets a sill or a lintel', () => {
  it.each([
    ['sill', 'Set sill'],
    ['lintel', 'Set lintel'],
  ] as const)('names the %s in its description', (part, description) => {
    const command = setOnTheWindow(part, { kind: 'none' })

    expect(command.type).toBe(SET_OPENING_SILL_OR_LINTEL)
    expect(command.type).toBe('floor/set-opening-sill-or-lintel')
    expect(command.description).toBe(description)
  })

  it('is one undo step that gives back the earlier opening', () => {
    const project = houseWithAWindowAndADoor()
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(setOnTheWindow('sill', { kind: 'stone', height: STONE_HEIGHT_MM }))

    expect(dispatcher.history()).toHaveLength(1)

    dispatcher.undo()

    expect(project).toStrictEqual(before)
  })

  it('changes only the opening it names', () => {
    const project = houseWithAWindowAndADoor()
    const door = structuredClone(openingNamed(project, DOOR_ID))

    dispatcherFor(project).dispatch(setOnTheWindow('lintel', { kind: 'none' }))

    expect(windowOf(project).lintel).toStrictEqual({ kind: 'none' })
    expect(openingNamed(project, DOOR_ID)).toStrictEqual(door)
    expect(project.floors[0]?.openings.map(({ id }) => id)).toEqual([WINDOW_ID, DOOR_ID])
  })
})

const REFUSED_SIZES: ReadonlyArray<[Size, number, 'length/positive' | 'length/non-negative']> = [
  ['height', 0, 'length/positive'],
  ['height', -5, 'length/positive'],
  ['height', Number.NaN, 'length/positive'],
  ['height', MAX_LENGTH_MM + 1, 'length/positive'],
  ['projection', 0, 'length/positive'],
  ['projection', -5, 'length/positive'],
  ['projection', Number.NaN, 'length/positive'],
  ['projection', MAX_LENGTH_MM + 1, 'length/positive'],
  ['extension', -1, 'length/non-negative'],
  ['extension', Number.NaN, 'length/non-negative'],
  ['extension', MAX_LENGTH_MM + 1, 'length/non-negative'],
]

const LABELS: Record<Size, string> = {
  height: 'Height',
  projection: 'Projection',
  extension: 'Extension',
}

describe.each(PARTS)('a %s that the command refuses', (part) => {
  it.each(REFUSED_SIZES)('has the %s %s, and the project stays as it was', (size, mm, rule) => {
    const project = houseWithAWindowAndADoor()
    const before = structuredClone(project)

    const rejection = refusalOf(
      dispatcherFor(project),
      setOnTheWindow(part, { kind: 'stone', [size]: mm }),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.detail).toEqual({ label: LABELS[size], valueMm: mm })
    expect(project).toStrictEqual(before)
  })

  it('is on an opening that the floor does not hold', () => {
    const project = houseWithAWindowAndADoor()
    const before = structuredClone(project)

    const rejection = refusalOf(
      dispatcherFor(project),
      setOpeningSillOrLintel(FLOOR_ID, 'missing', change(part, { kind: 'none' })),
    )

    expect(rejection.rule).toBe('opening/not-on-floor')
    expect(project).toStrictEqual(before)
  })

  it('is neither none nor stone, which is a fault and not a rejection', () => {
    const project = houseWithAWindowAndADoor()
    const before = structuredClone(project)
    const value = { kind: 'brick' } as unknown as SillOrLintelSetting

    expect(() => dispatcherFor(project).dispatch(setOnTheWindow(part, value))).toThrow(
      /rolled back/,
    )
    expect(project).toStrictEqual(before)
  })
})
