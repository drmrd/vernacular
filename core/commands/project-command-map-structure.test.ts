import { describe, expect, expectTypeOf, it } from 'vitest'
import * as walls from './handlers/wall-commands'
import type { ProjectCommand } from './project-command-map'
import { typesRegisteredBy } from './testing/types-registered-by'

const FLOOR = 'floor-ground'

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
