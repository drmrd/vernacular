import { describe, expect, it } from 'vitest'
import * as core from '../../index'
import {
  registerPaintCommands,
  SET_SURFACE_ENTRIES,
  setSurfaceEntries,
  type SurfaceEntryChange,
} from './paint-commands'
import { colorFromHex } from '../../color/color'
import { createEmptyProject } from '../../model/factories'
import {
  patternTreatment,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
} from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'

const STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'floor-ground' }
const WALL = exteriorRegionRef('wall-1', 'left')
const OTHER_WALL = exteriorRegionRef('wall-2', 'left')
const UNNAMED = exteriorRegionRef('wall-3', 'left')
const UPPER: SurfaceRef = { kind: 'story-exterior', floorId: 'floor-upper' }
const ATTIC: SurfaceRef = { kind: 'story-exterior', floorId: 'floor-attic' }

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'matte')
const OCHRE = solidTreatment(colorFromHex('#c8a04a'), 'matte')
const CREAM = solidTreatment(colorFromHex('#efe6d2'), 'matte')

function stoneAt(scale: number, stone = '#9a968c') {
  return patternTreatment('coursed-stone', scale, [colorFromHex(stone), colorFromHex('#c9c4b6')])
}

function projectHolding(paint?: Project['paint']): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return paint === undefined ? project : { ...project, paint }
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPaintCommands(registry)
  return new Dispatcher(project, registry)
}

function change(changes: readonly SurfaceEntryChange[]) {
  return setSurfaceEntries(changes, 'Clad the walls')
}

/** A project with three entries, and a change that stores two surfaces and removes one. */
function storeTwoRemoveOne() {
  const before = {
    [surfaceKey(WALL)]: SAGE,
    [surfaceKey(OTHER_WALL)]: OCHRE,
    [surfaceKey(UNNAMED)]: CREAM,
  }
  const project = projectHolding({ ...before })
  const command = change([
    { surface: STORY, treatment: OCHRE },
    { surface: WALL, treatment: CREAM },
    { surface: OTHER_WALL },
  ])
  const after = {
    [surfaceKey(STORY)]: OCHRE,
    [surfaceKey(WALL)]: CREAM,
    [surfaceKey(UNNAMED)]: CREAM,
  }
  return { project, command, before, after }
}

describe('the command that writes several surfaces', () => {
  it('carries one key for each change, with no treatment for a removal', () => {
    const command = change([{ surface: STORY, treatment: SAGE }, { surface: WALL }])

    expect(SET_SURFACE_ENTRIES).toBe('paint/set-entries')
    expect(command).toEqual({
      type: SET_SURFACE_ENTRIES,
      params: {
        entries: [{ key: surfaceKey(STORY), treatment: SAGE }, { key: surfaceKey(WALL) }],
      },
      description: 'Clad the walls',
    })
  })

  it('is exported by core', () => {
    expect(core.setSurfaceEntries).toBeTypeOf('function')
    expect(core.SET_SURFACE_ENTRIES).toBe('paint/set-entries')
  })

  it('stores two entries and removes one as one history entry', () => {
    const { project, command, after } = storeTwoRemoveOne()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(command)

    expect(project.paint).toEqual(after)
    expect(dispatcher.history()).toHaveLength(1)
  })

  it('takes all of its changes back with one undo and does them again with one redo', () => {
    const { project, command, before, after } = storeTwoRemoveOne()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(command)

    dispatcher.undo()

    expect(project.paint).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)

    dispatcher.redo()

    expect(project.paint).toEqual(after)
  })

  it('leaves an entry that it does not name as the same object', () => {
    const unnamed = stoneAt(150)
    const project = projectHolding({ [surfaceKey(UNNAMED)]: unnamed })

    dispatcherFor(project).dispatch(change([{ surface: STORY, treatment: SAGE }]))

    expect(project.paint?.[surfaceKey(STORY)]).toEqual(SAGE)
    expect(project.paint?.[surfaceKey(UNNAMED)]).toBe(unnamed)
  })

  it('leaves no paint when it removes the last entry, and undo brings the entry back', () => {
    const project = projectHolding({ [surfaceKey(WALL)]: SAGE })
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(change([{ surface: WALL }]))

    expect(project.paint).toBeUndefined()

    dispatcher.undo()

    expect(project.paint).toEqual({ [surfaceKey(WALL)]: SAGE })
  })
})

describe('writing several surfaces with nothing to change', () => {
  const nothingToDo: [string, SurfaceEntryChange[]][] = [
    ['an empty list', []],
    ['only removals of entries that are not there', [{ surface: STORY }, { surface: WALL }]],
  ]

  it.each(nothingToDo)('is unchanged for %s', (_name, changes) => {
    const project = projectHolding({ [surfaceKey(UNNAMED)]: SAGE })
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(change(changes))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toEqual([])
    expect(project.paint).toEqual({ [surfaceKey(UNNAMED)]: SAGE })
  })

  it.each(nothingToDo)('is unchanged for %s on a project with no paint', (_name, changes) => {
    const project = projectHolding()
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(change(changes))

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toEqual([])
    expect(Object.hasOwn(project, 'paint')).toBe(false)
  })
})

describe('two changes to one surface in one command', () => {
  it.each([
    ['two treatments', [SAGE, OCHRE], OCHRE],
    ['a removal and then a treatment', [undefined, OCHRE], OCHRE],
    ['a treatment and then a removal', [OCHRE, undefined], undefined],
  ])('takes the last of %s', (_name, treatments, expected) => {
    const project = projectHolding({ [surfaceKey(WALL)]: CREAM })
    const changes = treatments.map((treatment) =>
      treatment === undefined ? { surface: WALL } : { surface: WALL, treatment },
    )

    dispatcherFor(project).dispatch(change(changes))

    expect(project.paint?.[surfaceKey(WALL)]).toEqual(expected)
  })
})

describe('copying a pattern that is stored with a size out of range', () => {
  const held = stoneAt(0)
  const copy = stoneAt(0, '#8a3b2e')
  const story = surfaceKey(STORY)
  const wall = surfaceKey(WALL)
  const other = surfaceKey(OTHER_WALL)
  const removal = { surface: WALL }
  const moved = { surface: OTHER_WALL, treatment: copy }

  it.each([
    {
      name: 'a story cladding on two other stories',
      before: { [story]: held },
      changes: [UPPER, ATTIC].map((surface) => ({ surface, treatment: held })),
      after: { [story]: held, [surfaceKey(UPPER)]: held, [surfaceKey(ATTIC)]: held },
    },
    {
      name: 'a copy on a wall',
      before: { [story]: held },
      changes: [{ surface: WALL, treatment: copy }],
      after: { [story]: held, [wall]: copy },
    },
    {
      name: 'a copy of an entry removed before it',
      before: { [wall]: held },
      changes: [removal, moved],
      after: { [other]: copy },
    },
    {
      name: 'a copy of an entry removed after it',
      before: { [wall]: held },
      changes: [moved, removal],
      after: { [other]: copy },
    },
  ])('stores $name', ({ before, changes, after }) => {
    const project = projectHolding(before)

    dispatcherFor(project).dispatch(change(changes))

    expect(project.paint).toEqual(after)
  })

  it('refuses two changes that only each other could allow, on a project with no paint', () => {
    const project = projectHolding()
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(change([{ surface: WALL, treatment: held }, moved]))

    expect(rejectionOfOutcome(outcome).rule).toBe('length/positive')
    expect(Object.hasOwn(project, 'paint')).toBe(false)
    expect(dispatcher.history()).toEqual([])
  })
})

describe('a change that the command cannot write', () => {
  it('rejects a pattern with a bad size and changes no entry', () => {
    const project = projectHolding({ [surfaceKey(WALL)]: SAGE })
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(
      change([
        { surface: STORY, treatment: OCHRE },
        { surface: WALL },
        { surface: OTHER_WALL, treatment: stoneAt(0) },
      ]),
    )

    const rejection = rejectionOfOutcome(outcome)
    expect(rejection.rule).toBe('length/positive')
    expect(rejection.detail).toEqual({ label: 'Size', valueMm: 0 })
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it('takes a bad size that the entry of the surface already holds', () => {
    const project = projectHolding({ [surfaceKey(WALL)]: stoneAt(0) })

    dispatcherFor(project).dispatch(change([{ surface: WALL, treatment: stoneAt(0, '#8a3b2e') }]))

    expect(project.paint?.[surfaceKey(WALL)]).toEqual(stoneAt(0, '#8a3b2e'))
  })

  const room = { id: 'room:wall-1|wall-2', floorId: 'floor-ground' }
  const recorded = { ...room, recordId: 'room-record-1' }

  it.each([
    ['a finish for a floor of a room', roomSurfaceRef('room-floor', recorded), SAGE],
    ['a finish for a ceiling of a room with no record', roomSurfaceRef('room-ceiling', room), SAGE],
    ['a removal from a floor of a room', roomSurfaceRef('room-floor', recorded), undefined],
  ])('throws for %s and changes nothing', (_name, surface, treatment) => {
    const project = projectHolding({ [surfaceKey(WALL)]: SAGE })
    const before = structuredClone(project)
    const roomChange = treatment === undefined ? { surface } : { surface, treatment }

    expect(() =>
      dispatcherFor(project).dispatch(change([{ surface: STORY, treatment: OCHRE }, roomChange])),
    ).toThrow(/room/i)

    expect(project).toEqual(before)
  })
})
