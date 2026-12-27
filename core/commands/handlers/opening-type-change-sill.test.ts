import { describe, expect, it } from 'vitest'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { OpeningLintel, OpeningSill } from '../../model/opening-sill-and-lintel'
import type { Opening, Project } from '../../model/types'
import { registerOpeningCommands, setOpeningType } from './opening-commands'

const FLOOR_ID = 'ground'
const HOST_WALL_ID = 'wall-1'
const OPENING_ID = 'opening-1'

const STONE_SILL: OpeningSill = { kind: 'stone', height: 150 }
const STONE_LINTEL: OpeningLintel = { kind: 'stone', height: 250 }

type StoredSettings = Pick<Opening, 'sill' | 'lintel'>

interface TypeChange {
  change: string
  from: string
  to: string
  stored: StoredSettings
}

function houseWithAnOpening(type: string, stored: StoredSettings): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 3000, y: 0 }, { id: HOST_WALL_ID })
  const opening = createOpening({
    id: OPENING_ID,
    type,
    hostWallId: HOST_WALL_ID,
    position: 1500,
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID, walls: [wall] })]
  project.floors[0]!.openings = [{ ...opening, ...stored }]
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerOpeningCommands(registry)
  return new Dispatcher(project, registry)
}

function openingOf(project: Project): Opening {
  const opening = project.floors[0]?.openings[0]
  if (!opening) throw new Error('The house holds one opening')
  return opening
}

function retyped({ from, to, stored }: TypeChange): Opening {
  const project = houseWithAnOpening(from, stored)
  dispatcherFor(project).dispatch(setOpeningType(FLOOR_ID, OPENING_ID, to))
  return openingOf(project)
}

const WINDOW_WITH_STONES_TO_DOOR: TypeChange = {
  change: 'a window with a stone sill becomes a door',
  from: 'double-hung-window',
  to: 'single-swing-door',
  stored: { sill: STONE_SILL, lintel: STONE_LINTEL },
}

describe('setOpeningType and the stored sill and lintel', () => {
  it.each<TypeChange>([
    WINDOW_WITH_STONES_TO_DOOR,
    {
      change: 'a window set to have no sill becomes a door',
      from: 'double-hung-window',
      to: 'single-swing-door',
      stored: { sill: { kind: 'none' }, lintel: STONE_LINTEL },
    },
    {
      change: 'a door with a threshold stone becomes a window',
      from: 'single-swing-door',
      to: 'double-hung-window',
      stored: { sill: { kind: 'stone' }, lintel: { kind: 'none' } },
    },
  ])('clears the stored sill and keeps the stored lintel when $change', (typeChange) => {
    const opening = retyped(typeChange)

    expect(opening.type).toBe(typeChange.to)
    expect('sill' in opening).toBe(false)
    expect(opening.lintel).toStrictEqual(typeChange.stored.lintel)
  })

  it.each<TypeChange>([
    { ...WINDOW_WITH_STONES_TO_DOOR, change: 'a window becomes another', to: 'casement-window' },
    {
      change: 'a door becomes another door',
      from: 'single-swing-door',
      to: 'pocket-door',
      stored: { sill: { kind: 'stone' } },
    },
    { ...WINDOW_WITH_STONES_TO_DOOR, change: 'a window gets an arch', to: 'arched-window' },
  ])('keeps the stored sill and lintel when $change', (typeChange) => {
    const opening = retyped(typeChange)

    expect(opening.type).toBe(typeChange.to)
    expect(opening.sill).toStrictEqual(typeChange.stored.sill)
    expect(opening.lintel).toStrictEqual(typeChange.stored.lintel)
  })

  it.each<TypeChange>([
    {
      change: 'a window becomes a door',
      from: 'double-hung-window',
      to: 'single-swing-door',
      stored: {},
    },
    {
      change: 'a door becomes a window',
      from: 'single-swing-door',
      to: 'double-hung-window',
      stored: {},
    },
  ])('adds no sill or lintel key when $change with nothing stored', (typeChange) => {
    const opening = retyped(typeChange)

    expect('sill' in opening).toBe(false)
    expect('lintel' in opening).toBe(false)
  })

  it('gives the cleared sill of a window back on one undo', () => {
    const { from, to, stored } = WINDOW_WITH_STONES_TO_DOOR
    const project = houseWithAnOpening(from, stored)
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setOpeningType(FLOOR_ID, OPENING_ID, to))
    expect('sill' in openingOf(project)).toBe(false)

    dispatcher.undo()

    expect(openingOf(project).type).toBe(from)
    expect(openingOf(project).sill).toStrictEqual(STONE_SILL)
  })
})
