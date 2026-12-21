import { describe, expect, it } from 'vitest'
import type { RuleName } from '../../model/rejection'
import type { Chimney, Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import {
  SET_CHIMNEY,
  addChimney,
  removeChimney,
  setChimney,
  type ChimneyChanges,
} from './chimney-commands'
import {
  chimneyDispatcher,
  captureFailure,
  chimneyProject,
  originChimney,
  UPPER_FLOOR_ID,
} from '../testing/chimney-fixture'
import { rejectionOfOutcome } from '../testing/outcome-of'

function findChimney(project: Project, id: string): Chimney {
  const found = project.chimneys?.find((chimney) => chimney.id === id)
  if (!found) throw new Error(`no chimney ${id}`)
  return found
}

describe('the command that changes a chimney stack', () => {
  it('is project/set-chimney and is named Change chimney in the history list', () => {
    expect(SET_CHIMNEY).toBe('project/set-chimney')
    expect(setChimney('c1', { width: 700 }).type).toBe(SET_CHIMNEY)
    expect(setChimney('c1', { width: 700 }).description).toBe('Change chimney')
  })
})

describe('changing a chimney stack', () => {
  it.each([
    ['position', { position: { x: 1200, y: 3400 } }],
    ['width', { width: 700 }],
    ['depth', { depth: 800 }],
    ['rotation', { rotation: Math.PI / 4 }],
    ['base floor', { baseFloorId: UPPER_FLOOR_ID }],
    ['height above the roof', { heightAboveRoof: 1200 }],
  ] satisfies [string, ChimneyChanges][])('changes the %s alone', (_name, changes) => {
    const project = chimneyProject([originChimney('c1'), originChimney('c2')])
    const untouched = findChimney(project, 'c2')
    const before = findChimney(project, 'c1')

    chimneyDispatcher(project).dispatch(setChimney('c1', changes))

    expect(findChimney(project, 'c1')).toEqual({ ...before, ...changes })
    expect(findChimney(project, 'c2')).toBe(untouched)
  })

  it('throws for a stack id that is not in the list', () => {
    const project = chimneyProject([originChimney('c1')])
    const before = structuredClone(project)

    const command = setChimney('missing', { width: 700 })

    const failure = captureFailure(() => chimneyDispatcher(project).dispatch(command))

    expect((failure.cause as Error).message).toMatch(/Chimney not found/)
    expect(project).toEqual(before)
  })

  it.each([
    ['a width of 0', { width: 0 }, 'chimney/footprint-measure'],
    ['a negative width', { width: -1 }, 'chimney/footprint-measure'],
    ['a depth of 0', { depth: 0 }, 'chimney/footprint-measure'],
    ['a negative depth', { depth: -610 }, 'chimney/footprint-measure'],
    ['a negative height above the roof', { heightAboveRoof: -1 }, 'chimney/height-above-roof'],
  ] satisfies [string, ChimneyChanges, RuleName][])(
    'rejects %s, names its rule, and changes nothing',
    (_name, changes, rule) => {
      const project = chimneyProject([originChimney('c1')])
      const before = structuredClone(project)

      const outcome = chimneyDispatcher(project).dispatch(setChimney('c1', changes))

      expect(rejectionOfOutcome(outcome).rule).toBe(rule)
      expect(project).toEqual(before)
    },
  )

  it.each([
    ['a width that is not a number', { width: Number.NaN }],
    ['a depth that is infinite', { depth: Number.POSITIVE_INFINITY }],
    ['a rotation that is not finite', { rotation: Number.POSITIVE_INFINITY }],
    ['a position that is not finite', { position: { x: Number.NaN, y: 0 } }],
    ['a base floor that is not in the project', { baseFloorId: 'floor-missing' }],
  ] satisfies [string, ChimneyChanges][])('throws for %s and changes nothing', (_name, changes) => {
    const project = chimneyProject([originChimney('c1')])
    const before = structuredClone(project)

    const command = setChimney('c1', changes)

    expect(() => chimneyDispatcher(project).dispatch(command)).toThrow()
    expect(project).toEqual(before)
  })

  it('restores the earlier values when the change is undone', () => {
    const project = chimneyProject([originChimney('c1')])
    const before = structuredClone(project)
    const dispatcher = chimneyDispatcher(project)

    dispatcher.dispatch(setChimney('c1', { width: 700, depth: 800 }))
    dispatcher.undo()

    expect(project).toEqual(before)
  })
})

describe('merging a run of changes to one chimney stack', () => {
  const previousMove = () => setChimney('c1', { position: { x: 100, y: 100 } })

  it('merges with a preceding change of the same fields on the same stack, keeping the later values', () => {
    const merged = setChimney('c1', { position: { x: 200, y: 300 } }).coalesceWith?.(previousMove())

    expect(merged?.type).toBe(SET_CHIMNEY)
    expect(merged?.params).toEqual({ chimneyId: 'c1', changes: { position: { x: 200, y: 300 } } })
  })

  it('merges a change of several fields whatever order the fields are listed in', () => {
    const merged = setChimney('c1', { depth: 800, width: 700 }).coalesceWith?.(
      setChimney('c1', { width: 600, depth: 600 }),
    )

    expect(merged?.params).toEqual({ chimneyId: 'c1', changes: { width: 700, depth: 800 } })
  })

  it('does not merge with a change to another stack', () => {
    expect(setChimney('c2', { position: { x: 5, y: 5 } }).coalesceWith?.(previousMove())).toBeNull()
  })

  it('does not merge with a change to another set of fields', () => {
    expect(setChimney('c1', { width: 700 }).coalesceWith?.(previousMove())).toBeNull()
    expect(
      setChimney('c1', { position: { x: 5, y: 5 }, width: 700 }).coalesceWith?.(previousMove()),
    ).toBeNull()
  })

  it('does not merge with a change to the same number of different fields', () => {
    const previous = setChimney('c1', { width: 600, depth: 600 })

    expect(setChimney('c1', { width: 700, rotation: 1 }).coalesceWith?.(previous)).toBeNull()
  })

  it('does not merge with a command of another type', () => {
    const other: ProjectCommand = removeChimney('c1')

    expect(setChimney('c1', { position: { x: 5, y: 5 } }).coalesceWith?.(other)).toBeNull()
    expect(
      setChimney('c1', { position: { x: 5, y: 5 } }).coalesceWith?.(
        addChimney(originChimney('c1')),
      ),
    ).toBeNull()
  })
})

describe('dragging a chimney stack', () => {
  it('undoes three position changes in a row in one step to the first position', () => {
    const project = chimneyProject([originChimney('c1')])
    const dispatcher = chimneyDispatcher(project)

    dispatcher.dispatch(setChimney('c1', { position: { x: 100, y: 100 } }))
    dispatcher.dispatch(setChimney('c1', { position: { x: 200, y: 200 } }))
    dispatcher.dispatch(setChimney('c1', { position: { x: 300, y: 300 } }))
    expect(findChimney(project, 'c1').position).toEqual({ x: 300, y: 300 })

    expect(dispatcher.undo().status).toBe('applied')
    expect(findChimney(project, 'c1').position).toEqual({ x: 0, y: 0 })
    expect(dispatcher.undo().status).toBe('unchanged')

    expect(dispatcher.redo().status).toBe('applied')
    expect(findChimney(project, 'c1').position).toEqual({ x: 300, y: 300 })
  })

  it('keeps a width change after a move as a second undo step', () => {
    const project = chimneyProject([originChimney('c1')])
    const dispatcher = chimneyDispatcher(project)

    dispatcher.dispatch(setChimney('c1', { position: { x: 100, y: 100 } }))
    dispatcher.dispatch(setChimney('c1', { width: 700 }))

    dispatcher.undo()
    expect(findChimney(project, 'c1').width).toBe(originChimney('c1').width)
    expect(findChimney(project, 'c1').position).toEqual({ x: 100, y: 100 })

    dispatcher.undo()
    expect(findChimney(project, 'c1').position).toEqual({ x: 0, y: 0 })
  })
})
