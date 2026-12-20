import { describe, expect, expectTypeOf, it } from 'vitest'
import type { LegacyCoalescing } from './command'
import * as bays from './handlers/bay-commands'
import { registerBayCommands } from './handlers/bay-command-handlers'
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

describe('the bay commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(registerBayCommands)).toEqual(
      [
        bays.ADD_BAY,
        bays.SET_BAY,
        bays.MOVE_BAY,
        bays.SET_BAY_FACET_WINDOWS,
        bays.SET_BAY_TYPE,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [bays.ADD_BAY]: ReturnType<typeof bays.addBay>
      [bays.SET_BAY]: ReturnType<typeof bays.setBay>
      [bays.SET_BAY_FACET_WINDOWS]: ReturnType<typeof bays.setBayFacetWindows>
      [bays.SET_BAY_TYPE]: ReturnType<typeof bays.setBayType>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('keep the merge of repeated edits beside the command of their type', () => {
    expectTypeOf(bays.moveBay).returns.toEqualTypeOf<
      ProjectCommand<typeof bays.MOVE_BAY> & LegacyCoalescing
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR }
    // @ts-expect-error an added bay needs the bay
    accepted({ type: bays.ADD_BAY, params, description: 'Add' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, bay: 'bay-1' }
    // @ts-expect-error the bay is a bay, not its id
    accepted({ type: bays.ADD_BAY, params, description: 'Add' })
  })
})
