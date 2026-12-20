import { describe, expect, expectTypeOf, it } from 'vitest'
import * as lights from './handlers/opening-light-commands'
import * as openings from './handlers/opening-commands'
import * as walls from './handlers/wall-commands'
import type { ProjectCommand } from './project-command-map'
import { typesRegisteredBy } from './testing/types-registered-by'

const FLOOR = 'floor-ground'
const OPENING = 'opening-main'

/** Gives the command back. A command the project map does not allow fails to compile at the call. */
function accepted(command: ProjectCommand): ProjectCommand {
  return command
}

describe('the wall commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(walls.registerWallCommands)).toEqual(
      [walls.ADD_WALL, walls.MOVE_WALL_ENDPOINT, walls.SET_WALL_THICKNESS].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    expectTypeOf(walls.addWall).returns.toEqualTypeOf<ProjectCommand<typeof walls.ADD_WALL>>()
    expectTypeOf(walls.moveWallEndpoint).returns.toEqualTypeOf<
      ProjectCommand<typeof walls.MOVE_WALL_ENDPOINT>
    >()
    expectTypeOf(walls.setWallThickness).returns.toEqualTypeOf<
      ProjectCommand<typeof walls.SET_WALL_THICKNESS>
    >()
  })

  it('do not compile with a missing parameter', () => {
    // @ts-expect-error a wall command needs the wall
    accepted({ type: walls.ADD_WALL, params: { floorId: FLOOR }, description: 'Add' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, wallId: 'wall-main', thickness: '114' }
    // @ts-expect-error the thickness is a number
    accepted({ type: walls.SET_WALL_THICKNESS, params, description: 'Set the thickness' })
  })
})

describe('the opening commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(openings.registerOpeningCommands)).toEqual(
      [
        openings.PLACE_OPENING,
        openings.MOVE_OPENING,
        openings.RESIZE_OPENING,
        openings.RESIZE_OPENING_EDGE,
        openings.FLIP_OPENING,
        openings.SET_OPENING_TYPE,
        openings.REMOVE_OPENING,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    expectTypeOf(openings.placeOpening).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.PLACE_OPENING>
    >()
    expectTypeOf(openings.moveOpening).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.MOVE_OPENING>
    >()
    expectTypeOf(openings.resizeOpening).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.RESIZE_OPENING>
    >()
    expectTypeOf(openings.resizeOpeningEdge).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.RESIZE_OPENING_EDGE>
    >()
    expectTypeOf(openings.flipOpening).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.FLIP_OPENING>
    >()
    expectTypeOf(openings.setOpeningType).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.SET_OPENING_TYPE>
    >()
    expectTypeOf(openings.removeOpening).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.REMOVE_OPENING>
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR, openingId: OPENING }
    // @ts-expect-error a move needs the position
    accepted({ type: openings.MOVE_OPENING, params, description: 'Move' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, openingId: OPENING, axis: 'sideways' } as const
    // @ts-expect-error an opening flips about its hinge or its facing
    accepted({ type: openings.FLIP_OPENING, params, description: 'Flip' })
  })
})

describe('the opening light commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(lights.registerOpeningLightCommands)).toEqual(
      [lights.SET_OPENING_LIGHT, lights.CLEAR_OPENING_LIGHT].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    expectTypeOf(lights.setOpeningLight).returns.toEqualTypeOf<
      ProjectCommand<typeof lights.SET_OPENING_LIGHT>
    >()
    expectTypeOf(lights.clearOpeningLight).returns.toEqualTypeOf<
      ProjectCommand<typeof lights.CLEAR_OPENING_LIGHT>
    >()
  })

  it('do not compile with a missing parameter', () => {
    // @ts-expect-error the command that sets the light needs the light
    accepted({ type: lights.SET_OPENING_LIGHT, params: {}, description: 'Set the light' })
  })

  it('do not compile with a parameter on the command that takes none', () => {
    const params = { light: 'noon' }
    // @ts-expect-error clearing the light takes no parameter
    accepted({ type: lights.CLEAR_OPENING_LIGHT, params, description: 'Clear the light' })
  })
})
