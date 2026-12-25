import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createWall } from '../../model/factories'
import type { Point, Project, Wall } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { registerTransformCommands, rotateEntities, selectionCenter } from './transform-commands'

const NAMED = ['ground-named', 'upper-named']
const PIVOT: Point = { x: 1000, y: 0 }
const QUARTER_TURN = Math.PI / 2

function wall(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id })
}

/** Two stories with one named wall each, and a third story with none. */
function threeStories(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const ground = [
    wall('ground-named', { x: 1000, y: 0 }, { x: 3000, y: 0 }),
    wall('ground-other', { x: 0, y: 500 }, { x: 0, y: 1500 }),
  ]
  const upper = [
    wall('upper-named', { x: 1000, y: 2000 }, { x: 3000, y: 2000 }),
    wall('upper-other', { x: 5000, y: 500 }, { x: 5000, y: 1500 }),
  ]
  const attic = [wall('attic-other', { x: 0, y: 9000 }, { x: 1000, y: 9000 })]
  project.floors = [
    createFloor('Ground', { id: 'ground', walls: ground }),
    createFloor('Upper', { id: 'upper', walls: upper }),
    createFloor('Attic', { id: 'attic', walls: attic }),
  ]
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerTransformCommands(registry)
  return new Dispatcher(project, registry)
}

function expectBetween(turned: Wall | undefined, start: Point, end: Point): void {
  expect(turned?.start.x).toBeCloseTo(start.x)
  expect(turned?.start.y).toBeCloseTo(start.y)
  expect(turned?.end.x).toBeCloseTo(end.x)
  expect(turned?.end.y).toBeCloseTo(end.y)
}

describe('rotating entities that stand on several floors', () => {
  it('turns the named walls of two floors about the one given pivot', () => {
    const project = threeStories()

    dispatcherFor(project).dispatch(rotateEntities(NAMED, PIVOT, QUARTER_TURN))

    const [ground, upper] = project.floors
    expectBetween(ground?.walls[0], { x: 1000, y: 0 }, { x: 1000, y: 2000 })
    expectBetween(upper?.walls[0], { x: -1000, y: 0 }, { x: -1000, y: 2000 })
  })

  it('restores every turned floor with the undo of its one step', () => {
    const project = threeStories()
    const before = structuredClone(project.floors)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(rotateEntities(NAMED, PIVOT, QUARTER_TURN))
    expect(dispatcher.history()).toHaveLength(1)
    dispatcher.undo()

    expect(project.floors).toEqual(before)
  })

  it('keeps the identity of each wall that is not named and of a floor without a named one', () => {
    const project = threeStories()
    const [ground, upper, attic] = project.floors

    dispatcherFor(project).dispatch(rotateEntities(NAMED, PIVOT, QUARTER_TURN))

    expect(project.floors[0]?.walls[1]).toBe(ground?.walls[1])
    expect(project.floors[1]?.walls[1]).toBe(upper?.walls[1])
    expect(project.floors[2]).toBe(attic)
  })

  it('changes nothing and records no undo step when no floor holds a named id', () => {
    const project = threeStories()
    const floors = [...project.floors]
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(rotateEntities(['nobody'], PIVOT, QUARTER_TURN))

    expect(outcome).toEqual({ status: 'unchanged' })
    project.floors.forEach((floor, index) => expect(floor).toBe(floors[index]))
    expect(dispatcher.history()).toEqual([])
  })
})

describe('the center of a selection that stands on several floors', () => {
  it('is the middle of the box around the entities of all of them', () => {
    expect(selectionCenter(threeStories().floors, NAMED)).toEqual({ x: 2000, y: 1000 })
  })
})
