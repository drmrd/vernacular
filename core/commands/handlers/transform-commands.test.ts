import { describe, it, expect } from 'vitest'
import {
  rotateEntities,
  pasteEntities,
  selectionCenter,
  registerTransformCommands,
  ROTATE_ENTITIES,
  PASTE_ENTITIES,
} from './transform-commands'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { buildClipboardSnapshot, instantiateClipboard } from '../../clipboard/clipboard'
import {
  createEmptyProject,
  createFloor,
  createWall,
  createOpening,
  createDimension,
} from '../../model/factories'
import type { Floor, Opening, Project, Wall } from '../../model/types'
import type { Bay } from '../../model/bay'
import { expandBays } from '../../bay/bay-expansion'
import { sampleBay } from '../../bay/bay-test-support'
import { rejectionOfOutcome } from '../testing/outcome-of'

const FLOOR_ID = 'g'
const FLOAT_TOLERANCE = 1e-9

function projectWithMixedEntities(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const w1 = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'w1' })
  const w2 = createWall({ x: 0, y: 500 }, { x: 0, y: 1500 }, { id: 'w2' })
  const o1 = createOpening({
    type: 'single-swing-door',
    hostWallId: 'w1',
    position: 500,
    id: 'o1',
  })
  const d1 = createDimension({ start: { x: 0, y: 0 }, end: { x: 300, y: 400 }, id: 'd1' })
  const floor = createFloor('Ground', { id: FLOOR_ID, walls: [w1, w2] })
  floor.openings = [o1]
  floor.dimensions = [d1]
  project.floors = [floor]
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerTransformCommands(registry)
  return new Dispatcher(project, registry)
}

function floorOf(project: Project): Floor {
  const floor = project.floors[0]
  if (floor === undefined) {
    throw new Error('expected a ground floor')
  }
  return floor
}

describe('rotateEntities', () => {
  it('rotates the selected wall endpoints about the pivot', () => {
    const project = projectWithMixedEntities()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(rotateEntities(['w1'], { x: 0, y: 0 }, Math.PI / 2))

    const rotated = floorOf(project).walls[0]
    expect(rotated?.start.x).toBeCloseTo(0)
    expect(rotated?.start.y).toBeCloseTo(0)
    expect(rotated?.end.x).toBeCloseTo(0)
    expect(rotated?.end.y).toBeCloseTo(1000)
  })

  it('leaves an unselected dimension reference-equal', () => {
    const project = projectWithMixedEntities()
    const dimension = floorOf(project).dimensions[0]
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(rotateEntities(['w1'], { x: 0, y: 0 }, Math.PI / 2))

    expect(floorOf(project).dimensions[0]).toBe(dimension)
  })

  it('restores the original floor on undo', () => {
    const project = projectWithMixedEntities()
    const before = structuredClone(floorOf(project))
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(rotateEntities(['w1'], { x: 0, y: 0 }, Math.PI / 2))
    dispatcher.undo()

    const after = floorOf(project)
    expect(after.walls[0]?.start.x).toBeCloseTo(before.walls[0]?.start.x ?? NaN, FLOAT_TOLERANCE)
    expect(after.walls[0]?.end.x).toBeCloseTo(before.walls[0]?.end.x ?? NaN, FLOAT_TOLERANCE)
    expect(after.walls[0]?.end.y).toBeCloseTo(before.walls[0]?.end.y ?? NaN, FLOAT_TOLERANCE)
  })

  it('carries a stable command type', () => {
    expect(rotateEntities(['w1'], { x: 0, y: 0 }, Math.PI / 2).type).toBe(ROTATE_ENTITIES)
  })
})

function sequentialMintId(): () => string {
  let next = 0
  return () => {
    next += 1
    return `paste-${String(next)}`
  }
}

describe('pasteEntities', () => {
  function projectWithSiblingFloor(): Project {
    const project = projectWithMixedEntities()
    project.floors = [...project.floors, createFloor('Upper', { id: 'upper' })]
    return project
  }

  function instantiatedFor(floor: Floor) {
    const snapshot = buildClipboardSnapshot(floor, ['w1', 'd1'])
    return instantiateClipboard(snapshot, { x: 100, y: 0 }, sequentialMintId())
  }

  it('appends exactly the instantiated walls, openings, and dimensions to the floor', () => {
    const project = projectWithSiblingFloor()
    const dispatcher = dispatcherFor(project)
    const instantiated = instantiatedFor(floorOf(project))

    dispatcher.dispatch(pasteEntities(FLOOR_ID, instantiated))

    const floor = floorOf(project)
    expect(floor.walls).toHaveLength(3)
    expect(floor.walls[2]).toBe(instantiated.walls[0])
    expect(floor.openings).toHaveLength(2)
    expect(floor.openings[1]).toBe(instantiated.openings[0])
    expect(floor.dimensions).toHaveLength(2)
    expect(floor.dimensions[1]).toBe(instantiated.dimensions[0])
  })

  it('keeps the original wall, opening, and dimension at the front of each list', () => {
    const project = projectWithSiblingFloor()
    const dispatcher = dispatcherFor(project)
    const instantiated = instantiatedFor(floorOf(project))

    dispatcher.dispatch(pasteEntities(FLOOR_ID, instantiated))

    const floor = floorOf(project)
    expect(floor.walls[0]?.id).toBe('w1')
    expect(floor.openings[0]?.id).toBe('o1')
    expect(floor.dimensions[0]?.id).toBe('d1')
  })

  it('leaves a sibling floor reference-equal', () => {
    const project = projectWithSiblingFloor()
    const sibling = project.floors[1]
    const dispatcher = dispatcherFor(project)
    const instantiated = instantiatedFor(floorOf(project))

    dispatcher.dispatch(pasteEntities(FLOOR_ID, instantiated))

    expect(project.floors[1]).toBe(sibling)
  })

  it('removes exactly the pasted entities on undo', () => {
    const project = projectWithSiblingFloor()
    const before = structuredClone(floorOf(project))
    const dispatcher = dispatcherFor(project)
    const instantiated = instantiatedFor(floorOf(project))

    dispatcher.dispatch(pasteEntities(FLOOR_ID, instantiated))
    dispatcher.undo()

    expect(floorOf(project)).toEqual(before)
  })

  it('carries a stable command type', () => {
    const project = projectWithSiblingFloor()
    const instantiated = instantiatedFor(floorOf(project))

    expect(pasteEntities(FLOOR_ID, instantiated).type).toBe(PASTE_ENTITIES)
  })
})

const PASTED_WALL_LENGTH_MM = 8000
const BAY_POSITION_MM = 4000

function doorOn(hostWallId: string, id: string, position: number): Opening {
  return createOpening({ type: 'single-swing-door', hostWallId, position, id, width: 900 })
}

function pastedWall(): Wall {
  const start = { x: 0, y: 3000 }
  const end = { x: PASTED_WALL_LENGTH_MM, y: 3000 }
  return createWall(start, end, { id: 'w-pasted', thickness: 150 })
}

function pasteOf({ openings = [] as Opening[], walls = [pastedWall()], bays = [] as Bay[] }) {
  const ids = [...walls, ...openings, ...bays].map(({ id }) => id)
  return pasteEntities(FLOOR_ID, { walls, openings, dimensions: [], bays, ids })
}

describe('a paste that would leave two openings sharing a stretch of one wall', () => {
  it.each([
    [
      'two pasted openings on a pasted wall',
      pasteOf({
        openings: [doorOn('w-pasted', 'o-first', 1000), doorOn('w-pasted', 'o-second', 1300)],
      }),
    ],
    [
      'a pasted opening over one that stands on the floor',
      pasteOf({ walls: [], openings: [doorOn('w1', 'o-added', 500)] }),
    ],
  ])('is refused for %s and keeps the project', (_which, command) => {
    const project = projectWithMixedEntities()
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

    expect(rejection.rule).toBe('opening/no-overlap')
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it('is applied when the pasted openings only touch', () => {
    const openings = [doorOn('w-pasted', 'o-first', 1000), doorOn('w-pasted', 'o-second', 1900)]
    const dispatcher = dispatcherFor(projectWithMixedEntities())

    const outcome = dispatcher.dispatch(pasteOf({ openings }))

    expect(outcome.status).toBe('applied')
  })

  it('is applied when a pasted opening stands inside a pasted bay, which is set aside', () => {
    const openings = [doorOn('w-pasted', 'o-added', BAY_POSITION_MM)]
    const bays = [sampleBay({ hostWallId: 'w-pasted', position: BAY_POSITION_MM })]
    const project = projectWithMixedEntities()

    const outcome = dispatcherFor(project).dispatch(pasteOf({ openings, bays }))

    expect(outcome.status).toBe('applied')
    expect(expandBays(floorOf(project)).setAsideBayIds).toEqual(['bay-1'])
  })
})

describe('selectionCenter', () => {
  it('returns the midpoint of the selected entity bounding box', () => {
    const floor = floorOf(projectWithMixedEntities())

    expect(selectionCenter([floor], ['w1'])).toEqual({ x: 500, y: 0 })
  })

  it('returns the origin for an empty selection', () => {
    const floor = floorOf(projectWithMixedEntities())

    expect(selectionCenter([floor], [])).toEqual({ x: 0, y: 0 })
  })
})
