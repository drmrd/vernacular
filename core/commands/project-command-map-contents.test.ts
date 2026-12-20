import { describe, expect, expectTypeOf, it } from 'vitest'
import * as furniture from './handlers/furniture-commands'
import * as furnitureFit from './handlers/furniture-elevation-and-fit-commands'
import type { ProjectCommand, ProjectCommandType } from './project-command-map'
import { typesRegisteredBy } from './testing/types-registered-by'

const FLOOR = 'floor-ground'

/** The commands of the project map for the given types, by type. */
type CommandsByType<Types extends ProjectCommandType> = {
  [Type in Types]: ProjectCommand<Type>
}

/** Gives the command back. A command the project map does not allow fails to compile at the call. */
function accepted(command: ProjectCommand): ProjectCommand {
  return command
}

describe('the furniture commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(furniture.registerFurnitureCommands)).toEqual(
      [
        furniture.PLACE_FURNITURE,
        furniture.MOVE_FURNITURE,
        furniture.ROTATE_FURNITURE,
        furniture.RESIZE_FURNITURE,
        furniture.SET_FURNITURE_HEIGHT,
        furniture.SET_FURNITURE_NAME,
        furniture.REMOVE_FURNITURE,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [furniture.PLACE_FURNITURE]: ReturnType<typeof furniture.placeFurniture>
      [furniture.MOVE_FURNITURE]: ReturnType<typeof furniture.moveFurniture>
      [furniture.ROTATE_FURNITURE]: ReturnType<typeof furniture.rotateFurniture>
      [furniture.RESIZE_FURNITURE]: ReturnType<typeof furniture.resizeFurniture>
      [furniture.SET_FURNITURE_HEIGHT]: ReturnType<typeof furniture.setFurnitureHeight>
      [furniture.SET_FURNITURE_NAME]: ReturnType<typeof furniture.setFurnitureName>
      [furniture.REMOVE_FURNITURE]: ReturnType<typeof furniture.removeFurniture>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR, furnitureId: 'settee' }
    // @ts-expect-error a move needs the position
    accepted({ type: furniture.MOVE_FURNITURE, params, description: 'Move' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, furnitureId: 'settee', rotation: 'left' }
    // @ts-expect-error the rotation is a number
    accepted({ type: furniture.ROTATE_FURNITURE, params, description: 'Rotate' })
  })
})

describe('the furniture elevation and fit commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(furnitureFit.registerFurnitureElevationAndFitCommands)).toEqual(
      [furnitureFit.SET_FURNITURE_ELEVATION, furnitureFit.SET_FURNITURE_FIT].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [furnitureFit.SET_FURNITURE_ELEVATION]: ReturnType<typeof furnitureFit.setFurnitureElevation>
      [furnitureFit.SET_FURNITURE_FIT]: ReturnType<typeof furnitureFit.setFurnitureFit>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, furnitureId: 'settee', fit: 'crop' } as const
    // @ts-expect-error furniture does not fit its footprint in this way
    accepted({ type: furnitureFit.SET_FURNITURE_FIT, params, description: 'Fit' })
  })
})
