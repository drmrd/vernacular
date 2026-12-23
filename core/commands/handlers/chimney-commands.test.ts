// @vitest-environment node
// The byte codec is pure; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { decodeDocument } from '../../format/codec/decode-document'
import { encodeDocument } from '../../format/codec/encode-document'
import { createFloor } from '../../model/factories'
import { RuleError } from '../../model/require-rule'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import type { RuleName } from '../../model/rejection'
import type { Chimney, Project } from '../../model/types'
import { Dispatcher } from '../dispatcher'
import { rejectionOfOutcome } from '../testing/outcome-of'
import type { ProjectCommandMap } from '../project-command-map'
import { ADD_CHIMNEY, REMOVE_CHIMNEY, addChimney, removeChimney } from './chimney-commands'
import {
  captureFailure,
  chimneyDispatcher,
  chimneyProject,
  originChimney,
} from '../testing/chimney-fixture'
import { assignSurfaceTreatment, registerPaintCommands } from './paint-commands'

const SAGE = colorFromHex('#9aa583')
const WALL_FACE: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }

function chimneyRef(chimneyId: string): SurfaceRef {
  return { kind: 'chimney', chimneyId }
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  return chimneyDispatcher(project, registerPaintCommands)
}

function paintStack(dispatcher: Dispatcher<Project, ProjectCommandMap>, chimneyId: string): void {
  dispatcher.dispatch(assignSurfaceTreatment(chimneyRef(chimneyId), solidTreatment(SAGE, 'matte')))
}

describe('the command types of a chimney stack', () => {
  it('are project/add-chimney and project/remove-chimney', () => {
    expect(ADD_CHIMNEY).toBe('project/add-chimney')
    expect(REMOVE_CHIMNEY).toBe('project/remove-chimney')
  })

  it('are named for the history list', () => {
    expect(addChimney(originChimney('c1')).description).toBe('Add chimney')
    expect(removeChimney('c1').description).toBe('Remove chimney')
  })
})

describe('adding a chimney stack', () => {
  it('appends the stack after the ones already on the project', () => {
    const project = chimneyProject([originChimney('c1')])

    const beside = originChimney('c2', { position: { x: 2000, y: 0 } })
    dispatcherFor(project).dispatch(addChimney(beside))

    expect(project.chimneys?.map((chimney) => chimney.id)).toEqual(['c1', 'c2'])
  })

  it('creates the list when the project has none', () => {
    const project = chimneyProject()

    dispatcherFor(project).dispatch(addChimney(originChimney('c1')))

    expect(project.chimneys).toEqual([originChimney('c1')])
  })

  it('leaves a project with no chimneys key when the first add is undone', () => {
    const project = chimneyProject()
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addChimney(originChimney('c1')))
    dispatcher.undo()

    expect(project).toEqual(before)
    expect('chimneys' in project).toBe(false)
  })

  it('throws for a base floor that is not in the project', () => {
    const project = chimneyProject()

    expect(() =>
      dispatcherFor(project).dispatch(
        addChimney(originChimney('c1', { baseFloorId: 'floor-missing' })),
      ),
    ).toThrow()
    expect(project.chimneys).toBeUndefined()
  })

  it('accepts a base floor that is any floor of a multi-floor project and rejects one in none', () => {
    const project = chimneyProject()
    project.floors = [...project.floors, createFloor('Upper', { id: 'floor-upper' })]
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addChimney(originChimney('c1', { baseFloorId: 'floor-upper' })))

    expect(project.chimneys?.map((chimney) => chimney.id)).toEqual(['c1'])
    expect(() =>
      dispatcher.dispatch(addChimney(originChimney('c2', { baseFloorId: 'floor-missing' }))),
    ).toThrow()
    expect(project.chimneys).toHaveLength(1)
  })

  it.each([
    ['a width of 0', { width: 0 }, 'chimney/footprint-measure'],
    ['a negative width', { width: -1 }, 'chimney/footprint-measure'],
    ['a depth of 0', { depth: 0 }, 'chimney/footprint-measure'],
    ['a negative depth', { depth: -610 }, 'chimney/footprint-measure'],
    ['a negative height above the roof', { heightAboveRoof: -1 }, 'chimney/height-above-roof'],
  ] satisfies [string, Partial<Chimney>, RuleName][])(
    'rejects %s, names its rule, and changes nothing',
    (_name, overrides, rule) => {
      const project = chimneyProject()

      const outcome = dispatcherFor(project).dispatch(addChimney(originChimney('c1', overrides)))

      expect(rejectionOfOutcome(outcome).rule).toBe(rule)
      expect(project.chimneys).toBeUndefined()
    },
  )

  it.each([
    ['a width that is not a number', { width: Number.NaN }],
    ['a depth that is infinite', { depth: Number.POSITIVE_INFINITY }],
    ['a height above the roof that is infinite', { heightAboveRoof: Number.POSITIVE_INFINITY }],
    ['a position that is not finite', { position: { x: Number.NaN, y: 0 } }],
    ['a rotation that is not finite', { rotation: Number.POSITIVE_INFINITY }],
  ] satisfies [string, Partial<Chimney>][])('throws for %s', (_name, overrides) => {
    const project = chimneyProject()

    expect(() =>
      dispatcherFor(project).dispatch(addChimney(originChimney('c1', overrides))),
    ).toThrow()
    expect(project.chimneys).toBeUndefined()
  })

  it('tells the user a negative height above the roof is not allowed', () => {
    const project = chimneyProject()

    const outcome = dispatcherFor(project).dispatch(
      addChimney(originChimney('c1', { heightAboveRoof: -1 })),
    )

    expect(rejectionOfOutcome(outcome).message).toBe(
      'Chimney height above the roof must not be negative',
    )
  })

  it('refuses a base floor that does not exist with an error that is no RuleError', () => {
    const project = chimneyProject()

    const failure = captureFailure(() =>
      dispatcherFor(project).dispatch(
        addChimney(originChimney('c1', { baseFloorId: 'floor-missing' })),
      ),
    )

    expect(failure.cause).toBeInstanceOf(Error)
    expect(failure.cause).not.toBeInstanceOf(RuleError)
  })

  it('accepts a stack that ends exactly at the roof', () => {
    const project = chimneyProject()

    dispatcherFor(project).dispatch(addChimney(originChimney('c1', { heightAboveRoof: 0 })))

    expect(project.chimneys).toHaveLength(1)
  })

  it('throws for an id that is already in the list', () => {
    const project = chimneyProject([originChimney('c1')])

    expect(() => dispatcherFor(project).dispatch(addChimney(originChimney('c1')))).toThrow()
    expect(project.chimneys).toHaveLength(1)
  })
})

describe('removing a chimney stack', () => {
  it('drops the stack and keeps the others', () => {
    const project = chimneyProject([originChimney('c1'), originChimney('c2')])

    dispatcherFor(project).dispatch(removeChimney('c1'))

    expect(project.chimneys?.map((chimney) => chimney.id)).toEqual(['c2'])
  })

  it('removes the chimneys key when the last stack goes', () => {
    const project = chimneyProject([originChimney('c1')])

    dispatcherFor(project).dispatch(removeChimney('c1'))

    expect(project.chimneys).toBeUndefined()
    expect('chimneys' in project).toBe(false)
  })

  it('leaves a project deep-equal to the one before an add when the stack is removed again', () => {
    const project = chimneyProject()
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addChimney(originChimney('c1')))
    dispatcher.dispatch(removeChimney('c1'))

    expect(project).toEqual(before)
  })

  it('drops the paint entry of the stack and keeps every other paint entry', () => {
    const project = chimneyProject([originChimney('c1'), originChimney('c2')])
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
    const project = chimneyProject([originChimney('c1')])
    const dispatcher = dispatcherFor(project)
    paintStack(dispatcher, 'c1')

    dispatcher.dispatch(removeChimney('c1'))

    expect(project.paint).toBeUndefined()
  })

  it('restores the stack and its paint entry with one undo, and removes both again on redo', () => {
    const project = chimneyProject([originChimney('c1')])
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
    const project = chimneyProject([originChimney('c1')])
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
    const project = chimneyProject([originChimney('c1')])
    paintStack(dispatcherFor(project), 'c1')

    const result = decodeDocument(encodeDocument(project, undefined).bytes)

    if (!result.ok)
      throw new Error(`Expected the decode to succeed: ${JSON.stringify(result.failure)}`)
    expect(result.value.project.paint?.[surfaceKey(chimneyRef('c1'))]).toEqual(
      solidTreatment(SAGE, 'matte'),
    )
  })
})
