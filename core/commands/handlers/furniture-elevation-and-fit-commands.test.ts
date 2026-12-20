import { describe, it, expect } from 'vitest'
import {
  setFurnitureElevation,
  setFurnitureFit,
  registerFurnitureElevationAndFitCommands,
  SET_FURNITURE_ELEVATION,
  SET_FURNITURE_FIT,
} from './furniture-elevation-and-fit-commands'
import { placeFurniture, registerFurnitureCommands } from './furniture-commands'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { createEmptyProject, createFloor, createFurnitureInstance } from '../../model/factories'
import { InvalidLengthError } from '../../index'
import type { FurnitureInstance, Project } from '../../model/types'

const RAISED_MM = 2700

function furnitureFixture(id = 'fu-1'): FurnitureInstance {
  return createFurnitureInstance({
    assetRef: { scope: 'user', contentHash: 'hash-1' },
    position: { x: 100, y: 200 },
    footprint: { width: 600, depth: 600 },
    id,
  })
}

function projectWithTwoFloors(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'g' }), createFloor('Upper', { id: 'u' })]
  return project
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerFurnitureCommands(registry)
  registerFurnitureElevationAndFitCommands(registry)
  return new Dispatcher(project, registry)
}

describe('setFurnitureElevation', () => {
  it('carries a stable command type', () => {
    expect(SET_FURNITURE_ELEVATION).toBe('floor/set-furniture-elevation')
    expect(setFurnitureElevation('g', 'fu-1', RAISED_MM).type).toBe(SET_FURNITURE_ELEVATION)
  })

  it('raises the target instance to the given elevation', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))

    dispatcher.dispatch(setFurnitureElevation('g', instance.id, RAISED_MM))

    expect(project.floors[0]?.furniture[0]).toEqual({ ...instance, elevationZ: RAISED_MM })
  })

  it('puts the instance back on the floor at an elevation of 0', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))
    dispatcher.dispatch(setFurnitureElevation('g', instance.id, RAISED_MM))

    dispatcher.dispatch(setFurnitureElevation('g', instance.id, 0))

    expect(project.floors[0]?.furniture[0]?.elevationZ).toBe(0)
  })

  it('leaves a sibling instance reference-equal', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const target = furnitureFixture('fu-1')
    const sibling = furnitureFixture('fu-2')
    dispatcher.dispatch(placeFurniture('g', target))
    dispatcher.dispatch(placeFurniture('g', sibling))

    dispatcher.dispatch(setFurnitureElevation('g', target.id, RAISED_MM))

    expect(project.floors[0]?.furniture[1]).toBe(sibling)
  })

  it('restores the previous elevation on undo, in one step', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    project.floors[0]?.furniture.push(instance)
    dispatcher.dispatch(setFurnitureElevation('g', instance.id, RAISED_MM))

    dispatcher.undo()

    expect(project.floors[0]?.furniture[0]?.elevationZ).toBe(0)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it.each([
    ['negative', -1],
    ['not a number', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['above 100 meters', 100_001],
  ])('rejects an elevation that is %s', (_name, rejected) => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))

    let thrown: unknown
    expect(() => {
      try {
        dispatcher.dispatch(setFurnitureElevation('g', instance.id, rejected))
      } catch (error) {
        thrown = error
        throw error
      }
    }).toThrow(/rolled back/)

    expect((thrown as Error).cause).toBeInstanceOf(InvalidLengthError)
    expect(project.floors[0]?.furniture[0]).toEqual(instance)
  })

  it('accepts an elevation of exactly 100 meters', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))

    dispatcher.dispatch(setFurnitureElevation('g', instance.id, 100_000))

    expect(project.floors[0]?.furniture[0]?.elevationZ).toBe(100_000)
  })

  it('names the elevation in the rejection a caller can show', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))

    let thrown: unknown
    try {
      dispatcher.dispatch(setFurnitureElevation('g', instance.id, -1))
    } catch (error) {
      thrown = error
    }

    const cause = (thrown as Error).cause as InvalidLengthError
    expect(cause.label).toBe('Elevation')
    expect(cause.message).toBe('Elevation must be 0 or greater, up to 100 m')
  })
})

describe('setFurnitureFit', () => {
  it('carries a stable command type', () => {
    expect(SET_FURNITURE_FIT).toBe('floor/set-furniture-fit')
    expect(setFurnitureFit('g', 'fu-1', 'stretch').type).toBe(SET_FURNITURE_FIT)
  })

  it('stores stretch on the target instance', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))

    dispatcher.dispatch(setFurnitureFit('g', instance.id, 'stretch'))

    expect(project.floors[0]?.furniture[0]).toEqual({ ...instance, fit: 'stretch' })
  })

  it('removes the fit key when the fit returns to contain', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))
    dispatcher.dispatch(setFurnitureFit('g', instance.id, 'stretch'))

    dispatcher.dispatch(setFurnitureFit('g', instance.id, 'contain'))

    expect('fit' in project.floors[0]!.furniture[0]!).toBe(false)
  })

  it('leaves a sibling instance reference-equal', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const target = furnitureFixture('fu-1')
    const sibling = furnitureFixture('fu-2')
    dispatcher.dispatch(placeFurniture('g', target))
    dispatcher.dispatch(placeFurniture('g', sibling))

    dispatcher.dispatch(setFurnitureFit('g', target.id, 'stretch'))

    expect(project.floors[0]?.furniture[1]).toBe(sibling)
  })

  it('restores the previous fit on undo, in one step', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    project.floors[0]?.furniture.push(instance)
    dispatcher.dispatch(setFurnitureFit('g', instance.id, 'stretch'))

    dispatcher.undo()

    expect('fit' in project.floors[0]!.furniture[0]!).toBe(false)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('rejects a fit the model does not name', () => {
    const project = projectWithTwoFloors()
    const dispatcher = dispatcherFor(project)
    const instance = furnitureFixture()
    dispatcher.dispatch(placeFurniture('g', instance))

    let thrown: unknown
    expect(() => {
      try {
        dispatcher.dispatch(setFurnitureFit('g', instance.id, 'cover' as never))
      } catch (error) {
        thrown = error
        throw error
      }
    }).toThrow(/rolled back/)

    expect((thrown as Error).cause).toEqual(new Error('Unknown furniture fit: cover'))
    expect(project.floors[0]?.furniture[0]).toEqual(instance)
  })
})
