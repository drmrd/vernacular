// @vitest-environment node
// The byte codec is pure; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { decodeDocument } from '../../format/codec/decode-document'
import { encodeDocument } from '../../format/codec/encode-document'
import { createChimney, createEmptyProject, createFloor } from '../../model/factories'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import type { Chimney, Project } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import {
  ADD_CHIMNEY,
  REMOVE_CHIMNEY,
  addChimney,
  registerChimneyCommands,
  removeChimney,
} from './chimney-commands'
import { assignSurfaceTreatment, registerPaintCommands } from './paint-commands'

const GROUND_FLOOR_ID = 'floor-ground'
const SAGE = colorFromHex('#9aa583')
const WALL_FACE: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }

function chimneyAt(id: string, overrides: Partial<Chimney> = {}): Chimney {
  return {
    ...createChimney({ id, position: { x: 0, y: 0 }, baseFloorId: GROUND_FLOOR_ID }),
    ...overrides,
  }
}

function chimneyRef(chimneyId: string): SurfaceRef {
  return { kind: 'chimney', chimneyId }
}

function newProject(chimneys?: Chimney[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID })]
  if (chimneys) project.chimneys = chimneys
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project> {
  const registry = new CommandRegistry<Project>()
  registerChimneyCommands(registry)
  registerPaintCommands(registry)
  return new Dispatcher<Project>(project, registry)
}

function paintStack(dispatcher: Dispatcher<Project>, chimneyId: string): void {
  dispatcher.dispatch(assignSurfaceTreatment(chimneyRef(chimneyId), solidTreatment(SAGE, 'matte')))
}

describe('the command types of a chimney stack', () => {
  it('are project/add-chimney and project/remove-chimney', () => {
    expect(ADD_CHIMNEY).toBe('project/add-chimney')
    expect(REMOVE_CHIMNEY).toBe('project/remove-chimney')
  })

  it('are named for the history list', () => {
    expect(addChimney(chimneyAt('c1')).description).toBe('Add chimney')
    expect(removeChimney('c1').description).toBe('Remove chimney')
  })
})

describe('adding a chimney stack', () => {
  it('appends the stack after the ones already on the project', () => {
    const project = newProject([chimneyAt('c1')])

    dispatcherFor(project).dispatch(addChimney(chimneyAt('c2')))

    expect(project.chimneys?.map((chimney) => chimney.id)).toEqual(['c1', 'c2'])
  })

  it('creates the list when the project has none', () => {
    const project = newProject()

    dispatcherFor(project).dispatch(addChimney(chimneyAt('c1')))

    expect(project.chimneys).toEqual([chimneyAt('c1')])
  })

  it('leaves a project with no chimneys key when the first add is undone', () => {
    const project = newProject()
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addChimney(chimneyAt('c1')))
    dispatcher.undo()

    expect(project).toEqual(before)
    expect('chimneys' in project).toBe(false)
  })

  it('throws for a base floor that is not in the project', () => {
    const project = newProject()

    expect(() =>
      dispatcherFor(project).dispatch(
        addChimney(chimneyAt('c1', { baseFloorId: 'floor-missing' })),
      ),
    ).toThrow()
    expect(project.chimneys).toBeUndefined()
  })

  it('accepts a base floor that is any floor of a multi-floor project and rejects one in none', () => {
    const project = newProject()
    project.floors = [...project.floors, createFloor('Upper', { id: 'floor-upper' })]
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addChimney(chimneyAt('c1', { baseFloorId: 'floor-upper' })))

    expect(project.chimneys?.map((chimney) => chimney.id)).toEqual(['c1'])
    expect(() =>
      dispatcher.dispatch(addChimney(chimneyAt('c2', { baseFloorId: 'floor-missing' }))),
    ).toThrow()
    expect(project.chimneys).toHaveLength(1)
  })

  it.each([
    ['a width of 0', { width: 0 }],
    ['a negative width', { width: -1 }],
    ['a depth of 0', { depth: 0 }],
    ['a negative depth', { depth: -610 }],
    ['a negative height above the roof', { heightAboveRoof: -1 }],
    ['a width that is not a number', { width: Number.NaN }],
    ['a depth that is infinite', { depth: Number.POSITIVE_INFINITY }],
    ['a height above the roof that is infinite', { heightAboveRoof: Number.POSITIVE_INFINITY }],
    ['a position that is not finite', { position: { x: Number.NaN, y: 0 } }],
    ['a rotation that is not finite', { rotation: Number.POSITIVE_INFINITY }],
  ] satisfies [string, Partial<Chimney>][])('throws for %s', (_name, overrides) => {
    const project = newProject()

    expect(() => dispatcherFor(project).dispatch(addChimney(chimneyAt('c1', overrides)))).toThrow()
    expect(project.chimneys).toBeUndefined()
  })

  it('accepts a stack that ends exactly at the roof', () => {
    const project = newProject()

    dispatcherFor(project).dispatch(addChimney(chimneyAt('c1', { heightAboveRoof: 0 })))

    expect(project.chimneys).toHaveLength(1)
  })

  it('throws for an id that is already in the list', () => {
    const project = newProject([chimneyAt('c1')])

    expect(() => dispatcherFor(project).dispatch(addChimney(chimneyAt('c1')))).toThrow()
    expect(project.chimneys).toHaveLength(1)
  })
})

describe('removing a chimney stack', () => {
  it('drops the stack and keeps the others', () => {
    const project = newProject([chimneyAt('c1'), chimneyAt('c2')])

    dispatcherFor(project).dispatch(removeChimney('c1'))

    expect(project.chimneys?.map((chimney) => chimney.id)).toEqual(['c2'])
  })

  it('leaves the chimneys key undefined when the last stack goes', () => {
    const project = newProject([chimneyAt('c1')])

    dispatcherFor(project).dispatch(removeChimney('c1'))

    expect(project.chimneys).toBeUndefined()
    expect('chimneys' in project).toBe(false)
  })

  it('leaves a project deep-equal to the one before an add when the stack is removed again', () => {
    const project = newProject()
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addChimney(chimneyAt('c1')))
    dispatcher.dispatch(removeChimney('c1'))

    expect(project).toEqual(before)
  })

  it('drops the paint entry of the stack and keeps every other paint entry', () => {
    const project = newProject([chimneyAt('c1'), chimneyAt('c2')])
    const dispatcher = dispatcherFor(project)
    paintStack(dispatcher, 'c1')
    paintStack(dispatcher, 'c2')
    dispatcher.dispatch(assignSurfaceTreatment(WALL_FACE, solidTreatment(SAGE, 'matte')))

    dispatcher.dispatch(removeChimney('c1'))

    expect(Object.keys(project.paint ?? {}).sort()).toEqual(
      [surfaceKey(chimneyRef('c2')), surfaceKey(WALL_FACE)].sort(),
    )
  })

  it('leaves paint undefined when the stack held the last painted surface', () => {
    const project = newProject([chimneyAt('c1')])
    const dispatcher = dispatcherFor(project)
    paintStack(dispatcher, 'c1')

    dispatcher.dispatch(removeChimney('c1'))

    expect(project.paint).toBeUndefined()
  })

  it('restores the stack and its paint entry with one undo, and removes both again on redo', () => {
    const project = newProject([chimneyAt('c1')])
    const dispatcher = dispatcherFor(project)
    paintStack(dispatcher, 'c1')
    const before = structuredClone(project)

    dispatcher.dispatch(removeChimney('c1'))
    dispatcher.undo()

    expect(project).toEqual(before)

    dispatcher.redo()

    expect(project.chimneys).toBeUndefined()
    expect(project.paint).toBeUndefined()
  })

  it('changes nothing for an id that is not in the list', () => {
    const project = newProject([chimneyAt('c1')])
    paintStack(dispatcherFor(project), 'c1')
    const before = structuredClone(project)
    const { chimneys, paint } = project

    dispatcherFor(project).dispatch(removeChimney('c-missing'))

    expect(project).toEqual(before)
    expect(project.chimneys).toBe(chimneys)
    expect(project.paint).toBe(paint)
  })
})

describe('the finish of a chimney stack', () => {
  it('survives an encode and a decode', () => {
    const project = newProject([chimneyAt('c1')])
    paintStack(dispatcherFor(project), 'c1')

    const result = decodeDocument(encodeDocument(project, undefined).bytes)

    if (!result.ok)
      throw new Error(`Expected the decode to succeed: ${JSON.stringify(result.failure)}`)
    expect(result.value.project.paint?.[surfaceKey(chimneyRef('c1'))]).toEqual(
      solidTreatment(SAGE, 'matte'),
    )
  })
})
