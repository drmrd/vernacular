import { describe, expect, expectTypeOf, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { LegacyCoalescing } from './command'
import * as furniture from './handlers/furniture-commands'
import * as furnitureFit from './handlers/furniture-elevation-and-fit-commands'
import * as stairs from './handlers/stair-commands'
import * as chimneys from './handlers/chimney-commands'
import * as underlays from './handlers/underlay-commands'
import * as elements from './handlers/element-commands'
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

describe('the stair commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(stairs.registerStairCommands)).toEqual(
      [
        stairs.ADD_STAIR,
        stairs.REMOVE_STAIR,
        stairs.ROTATE_STAIR,
        stairs.SET_STAIR_RUN_TYPE,
        stairs.MOVE_STAIR,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [stairs.ADD_STAIR]: ReturnType<typeof stairs.addStair>
      [stairs.REMOVE_STAIR]: ReturnType<typeof stairs.removeStair>
      [stairs.ROTATE_STAIR]: ReturnType<typeof stairs.rotateStair>
      [stairs.SET_STAIR_RUN_TYPE]: ReturnType<typeof stairs.setStairRunType>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('keep the merge of repeated edits beside the command of their type', () => {
    expectTypeOf(stairs.moveStair).returns.toEqualTypeOf<
      ProjectCommand<typeof stairs.MOVE_STAIR> & LegacyCoalescing
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { stairId: 'stair-main' }
    // @ts-expect-error a move needs the position
    accepted({ type: stairs.MOVE_STAIR, params, description: 'Move' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { stairId: 'stair-main', runType: 'zigzag' } as const
    // @ts-expect-error no stair runs in a zigzag
    accepted({ type: stairs.SET_STAIR_RUN_TYPE, params, description: 'Turn' })
  })
})

describe('the chimney commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(chimneys.registerChimneyCommands)).toEqual(
      [chimneys.ADD_CHIMNEY, chimneys.REMOVE_CHIMNEY, chimneys.SET_CHIMNEY].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [chimneys.ADD_CHIMNEY]: ReturnType<typeof chimneys.addChimney>
      [chimneys.REMOVE_CHIMNEY]: ReturnType<typeof chimneys.removeChimney>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('keep the merge of repeated edits beside the command of their type', () => {
    expectTypeOf(chimneys.setChimney).returns.toEqualTypeOf<
      ProjectCommand<typeof chimneys.SET_CHIMNEY> & LegacyCoalescing
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { chimneyId: 'chimney-main' }
    // @ts-expect-error a change of a stack names the changed values
    accepted({ type: chimneys.SET_CHIMNEY, params, description: 'Change' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { chimneyId: 'chimney-main', changes: { width: '600' } }
    // @ts-expect-error the width is a number
    accepted({ type: chimneys.SET_CHIMNEY, params, description: 'Change' })
  })
})

describe('the underlay commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(underlays.registerUnderlayCommands)).toEqual(
      [
        underlays.PLACE_UNDERLAY,
        underlays.CALIBRATE_UNDERLAY,
        underlays.MOVE_UNDERLAY,
        underlays.SET_UNDERLAY_OPACITY,
        underlays.SET_UNDERLAY_VISIBILITY,
        underlays.REMOVE_UNDERLAY,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [underlays.PLACE_UNDERLAY]: ReturnType<typeof underlays.placeUnderlay>
      [underlays.CALIBRATE_UNDERLAY]: ReturnType<typeof underlays.calibrateUnderlay>
      [underlays.MOVE_UNDERLAY]: ReturnType<typeof underlays.moveUnderlay>
      [underlays.SET_UNDERLAY_OPACITY]: ReturnType<typeof underlays.setUnderlayOpacity>
      [underlays.SET_UNDERLAY_VISIBILITY]: ReturnType<typeof underlays.setUnderlayVisibility>
      [underlays.REMOVE_UNDERLAY]: ReturnType<typeof underlays.removeUnderlay>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR }
    // @ts-expect-error a removal needs the underlay
    accepted({ type: underlays.REMOVE_UNDERLAY, params, description: 'Remove' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, underlayId: 'sketch', opacity: 'half' }
    // @ts-expect-error the opacity is a number
    accepted({ type: underlays.SET_UNDERLAY_OPACITY, params, description: 'Fade' })
  })
})

describe('the element commands', () => {
  it('register by the types of the project map', () => {
    expect(
      typesRegisteredBy((registrar) =>
        elements.registerElementCommands(registrar, BUILTIN_ELEMENT_KINDS),
      ),
    ).toEqual([elements.REMOVE_ELEMENTS, elements.TRANSLATE_ELEMENTS].sort())
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [elements.REMOVE_ELEMENTS]: ReturnType<typeof elements.removeElements>
      [elements.TRANSLATE_ELEMENTS]: ReturnType<typeof elements.translateElements>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('do not compile with a missing parameter', () => {
    const params = { elements: [{ kind: 'wall', id: 'wall-main' }] }
    // @ts-expect-error a move needs the distance
    accepted({ type: elements.TRANSLATE_ELEMENTS, params, description: 'Move' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { elements: ['wall-main'] }
    // @ts-expect-error an element is named by its kind and its id
    accepted({ type: elements.REMOVE_ELEMENTS, params, description: 'Remove' })
  })
})
