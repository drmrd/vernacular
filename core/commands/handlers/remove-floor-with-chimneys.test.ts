// @vitest-environment node
// The byte codec is pure; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { checkCurrentSchema } from '../../format/current-schema'
import { encodeDocument } from '../../format/codec/encode-document'
import { createFloor } from '../../model/factories'
import type { Project } from '../../model/types'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { addChimney, removeChimney, setChimney } from './chimney-commands'
import { registerProjectCommands, removeFloor } from './project-commands'
import {
  captureFailure,
  chimneyDispatcher,
  chimneyProject,
  originChimney,
} from '../testing/chimney-fixture'

const GROUND_ID = 'floor-at-0'
const MIDDLE_ID = 'floor-at-3000'
const TOP_ID = 'floor-at-6000'
const MIDDLE_ELEVATION_MM = 3000
const TOP_ELEVATION_MM = 6000
const REFUSAL_MESSAGE =
  'Cannot remove this floor: a chimney stack stands on it. ' +
  'Move the stack to another floor or remove the stack first.'

function threeFloorProject(): Project {
  const project = chimneyProject()
  project.floors = [
    createFloor('Ground', { id: GROUND_ID, elevation: 0 }),
    createFloor('Middle', { id: MIDDLE_ID, elevation: MIDDLE_ELEVATION_MM }),
    createFloor('Top', { id: TOP_ID, elevation: TOP_ELEVATION_MM }),
  ]
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  return chimneyDispatcher(project, registerProjectCommands)
}

function standingOn(baseFloorId: string): Project {
  const project = threeFloorProject()
  dispatcherFor(project).dispatch(addChimney(originChimney('stack', { baseFloorId })))
  return project
}

function floorIds(project: Project): string[] {
  return project.floors.map((floor) => floor.id)
}

function strictFaultsOf(project: Project): unknown[] {
  const document = JSON.parse(new TextDecoder().decode(encodeDocument(project, undefined).bytes))
  return checkCurrentSchema(document, 'strict')
}

describe('removing a floor while a chimney stack stands on it', () => {
  it('is refused with an error that names the chimney rule, and the project stays as it was', () => {
    const project = standingOn(GROUND_ID)
    const before = structuredClone(project)

    const failure = captureFailure(() => dispatcherFor(project).dispatch(removeFloor(GROUND_ID)))

    expect((failure.cause as Error).message).toMatch(/chimney/i)
    expect(project).toEqual(before)
    expect(strictFaultsOf(project)).toEqual([])
  })

  it('tells the user to move the stack to another floor or remove the stack first', () => {
    const project = standingOn(GROUND_ID)

    const failure = captureFailure(() => dispatcherFor(project).dispatch(removeFloor(GROUND_ID)))

    expect((failure.cause as Error).message).toBe(REFUSAL_MESSAGE)
  })

  it('leaves no undo step behind, so the next undo reverts the placing of the stack', () => {
    const project = threeFloorProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(addChimney(originChimney('stack', { baseFloorId: GROUND_ID })))

    captureFailure(() => dispatcher.dispatch(removeFloor(GROUND_ID)))
    dispatcher.undo()

    expect(project.chimneys ?? []).toEqual([])
    expect(floorIds(project)).toEqual([GROUND_ID, MIDDLE_ID, TOP_ID])
  })

  it('is refused for the top floor when a stack is based on it', () => {
    const project = standingOn(TOP_ID)

    const failure = captureFailure(() => dispatcherFor(project).dispatch(removeFloor(TOP_ID)))

    expect((failure.cause as Error).message).toMatch(/chimney/i)
    expect(floorIds(project)).toEqual([GROUND_ID, MIDDLE_ID, TOP_ID])
  })

  it('is refused when only one of several stacks is based on the floor', () => {
    const project = standingOn(MIDDLE_ID)
    const other = originChimney('other', { baseFloorId: GROUND_ID, position: { x: 2000, y: 0 } })
    dispatcherFor(project).dispatch(addChimney(other))

    const failure = captureFailure(() => dispatcherFor(project).dispatch(removeFloor(MIDDLE_ID)))

    expect((failure.cause as Error).message).toMatch(/chimney/i)
  })
})

describe('removing a floor that no chimney stack stands on', () => {
  it('removes the floor, keeps the stacks list as it was, and restores the floor on undo', () => {
    const project = standingOn(GROUND_ID)
    const stacks = project.chimneys
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(removeFloor(TOP_ID))

    expect(floorIds(project)).toEqual([GROUND_ID, MIDDLE_ID])
    expect(project.chimneys).toBe(stacks)

    dispatcher.undo()

    expect(floorIds(project)).toEqual([GROUND_ID, MIDDLE_ID, TOP_ID])
  })

  it('removes the top floor when the stack is based on another floor', () => {
    const project = standingOn(MIDDLE_ID)

    dispatcherFor(project).dispatch(removeFloor(TOP_ID))

    expect(floorIds(project)).toEqual([GROUND_ID, MIDDLE_ID])
  })

  it('removes a floor of a project that has no chimney stacks', () => {
    const project = threeFloorProject()

    dispatcherFor(project).dispatch(removeFloor(GROUND_ID))

    expect(floorIds(project)).toEqual([MIDDLE_ID, TOP_ID])
    expect('chimneys' in project).toBe(false)
  })
})

describe('removing a floor after its stack no longer stands on it', () => {
  it('succeeds once the stack is moved to another base floor', () => {
    const project = standingOn(GROUND_ID)
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(setChimney('stack', { baseFloorId: MIDDLE_ID }))

    dispatcher.dispatch(removeFloor(GROUND_ID))

    expect(floorIds(project)).toEqual([MIDDLE_ID, TOP_ID])
    expect(project.chimneys?.[0]?.baseFloorId).toBe(MIDDLE_ID)
    expect(strictFaultsOf(project)).toEqual([])
  })

  it('succeeds once the stack is removed', () => {
    const project = standingOn(GROUND_ID)
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(removeChimney('stack'))

    dispatcher.dispatch(removeFloor(GROUND_ID))

    expect(floorIds(project)).toEqual([MIDDLE_ID, TOP_ID])
  })
})
