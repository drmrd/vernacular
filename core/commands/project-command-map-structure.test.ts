import { describe, expect, expectTypeOf, it } from 'vitest'
import * as dimensions from './handlers/dimension-commands'
import * as lights from './handlers/opening-light-commands'
import * as openings from './handlers/opening-commands'
import * as projects from './handlers/project-commands'
import * as rooms from './handlers/room-commands'
import * as transforms from './handlers/transform-commands'
import * as walls from './handlers/wall-commands'
import type { ProjectCommand } from './project-command-map'
import { typesRegisteredBy } from './testing/types-registered-by'

const FLOOR = 'floor-ground'
const OPENING = 'opening-main'
const ROOM = { roomId: 'room-key', recordId: 'room-record-main' }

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
        openings.SET_OPENING_PROJECTION,
        openings.SET_OPENING_SILL_OR_LINTEL,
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
    expectTypeOf(openings.setOpeningProjection).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.SET_OPENING_PROJECTION>
    >()
    expectTypeOf(openings.setOpeningSillOrLintel).returns.toEqualTypeOf<
      ProjectCommand<typeof openings.SET_OPENING_SILL_OR_LINTEL>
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

describe('the room commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(rooms.registerRoomCommands)).toEqual(
      [
        rooms.SET_ROOM_NAME,
        rooms.SET_ROOM_CUSTOM_POLYGON,
        rooms.SET_ROOM_PURPOSE,
        rooms.SET_ROOM_SUB_PURPOSE,
        rooms.SET_ROOM_PERIOD,
        rooms.SET_ROOM_STYLE,
        rooms.SET_ROOM_CEILING_HEIGHT,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    expectTypeOf(rooms.setRoomName).returns.toEqualTypeOf<
      ProjectCommand<typeof rooms.SET_ROOM_NAME>
    >()
    expectTypeOf(rooms.setRoomCustomPolygon).returns.toEqualTypeOf<
      ProjectCommand<typeof rooms.SET_ROOM_CUSTOM_POLYGON>
    >()
    expectTypeOf(rooms.setRoomPurpose).returns.toEqualTypeOf<
      ProjectCommand<typeof rooms.SET_ROOM_PURPOSE>
    >()
    expectTypeOf(rooms.setRoomSubPurpose).returns.toEqualTypeOf<
      ProjectCommand<typeof rooms.SET_ROOM_SUB_PURPOSE>
    >()
    expectTypeOf(rooms.setRoomPeriod).returns.toEqualTypeOf<
      ProjectCommand<typeof rooms.SET_ROOM_PERIOD>
    >()
    expectTypeOf(rooms.setRoomStyle).returns.toEqualTypeOf<
      ProjectCommand<typeof rooms.SET_ROOM_STYLE>
    >()
    expectTypeOf(rooms.setRoomCeilingHeight).returns.toEqualTypeOf<
      ProjectCommand<typeof rooms.SET_ROOM_CEILING_HEIGHT>
    >()
  })

  it('do not compile with a missing parameter', () => {
    // @ts-expect-error a command that clears the purpose still names the purpose
    accepted({ type: rooms.SET_ROOM_PURPOSE, params: { target: ROOM }, description: 'Clear' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { target: ROOM.roomId, name: 'Parlor' }
    // @ts-expect-error the target is the room and its record, not the id of the room
    accepted({ type: rooms.SET_ROOM_NAME, params, description: 'Name the room' })
  })
})

describe('the floor and project commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(projects.registerProjectCommands)).toEqual(
      [
        projects.RENAME_PROJECT,
        projects.SET_UNITS,
        projects.ADD_FLOOR,
        projects.REMOVE_FLOOR,
        projects.REORDER_FLOOR,
        projects.SET_FLOOR_PERIOD,
        projects.SET_FLOOR_STYLE,
        projects.SET_PROJECT_PERIOD,
        projects.SET_PROJECT_STYLE,
        projects.RENAME_FLOOR,
        projects.SET_FLOOR_CEILING_HEIGHT,
        projects.SET_FLOOR_ELEVATION,
        projects.SET_STORY_HEIGHT,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    expectTypeOf(projects.renameProject).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.RENAME_PROJECT>
    >()
    expectTypeOf(projects.setUnits).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_UNITS>
    >()
    expectTypeOf(projects.addFloor).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.ADD_FLOOR>
    >()
    expectTypeOf(projects.removeFloor).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.REMOVE_FLOOR>
    >()
    expectTypeOf(projects.reorderFloor).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.REORDER_FLOOR>
    >()
    expectTypeOf(projects.setFloorPeriod).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_FLOOR_PERIOD>
    >()
    expectTypeOf(projects.setFloorStyle).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_FLOOR_STYLE>
    >()
    expectTypeOf(projects.setProjectPeriod).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_PROJECT_PERIOD>
    >()
    expectTypeOf(projects.setProjectStyle).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_PROJECT_STYLE>
    >()
  })

  it('return the plain command of their type, with no function member', () => {
    expectTypeOf(projects.setFloorCeilingHeight).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_FLOOR_CEILING_HEIGHT>
    >()
    expectTypeOf(projects.setFloorElevation).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_FLOOR_ELEVATION>
    >()
    expectTypeOf(projects.setStoryHeight).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.SET_STORY_HEIGHT>
    >()
    expectTypeOf(projects.renameFloor).returns.toEqualTypeOf<
      ProjectCommand<typeof projects.RENAME_FLOOR>
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR }
    // @ts-expect-error a command that clears the period still names the period
    accepted({ type: projects.SET_FLOOR_PERIOD, params, description: 'Clear the period' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { units: 'cubits' } as const
    // @ts-expect-error cubits are not a system of units
    accepted({ type: projects.SET_UNITS, params, description: 'Set the units' })
  })
})

describe('the dimension commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(dimensions.registerDimensionCommands)).toEqual(
      [dimensions.ADD_DIMENSION, dimensions.REMOVE_DIMENSION].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    expectTypeOf(dimensions.addDimension).returns.toEqualTypeOf<
      ProjectCommand<typeof dimensions.ADD_DIMENSION>
    >()
    expectTypeOf(dimensions.removeDimension).returns.toEqualTypeOf<
      ProjectCommand<typeof dimensions.REMOVE_DIMENSION>
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR }
    // @ts-expect-error a removal needs the dimension
    accepted({ type: dimensions.REMOVE_DIMENSION, params, description: 'Remove' })
  })
})

describe('the transform commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(transforms.registerTransformCommands)).toEqual(
      [transforms.ROTATE_ENTITIES, transforms.PASTE_ENTITIES].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    expectTypeOf(transforms.rotateEntities).returns.toEqualTypeOf<
      ProjectCommand<typeof transforms.ROTATE_ENTITIES>
    >()
    expectTypeOf(transforms.pasteEntities).returns.toEqualTypeOf<
      ProjectCommand<typeof transforms.PASTE_ENTITIES>
    >()
  })

  it('do not compile with a wrong parameter', () => {
    const params = { entityIds: OPENING, pivot: { x: 0, y: 0 }, radians: 1 }
    // @ts-expect-error a rotation takes a list of ids
    accepted({ type: transforms.ROTATE_ENTITIES, params, description: 'Rotate' })
  })
})
