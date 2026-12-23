import { describe, expect, expectTypeOf, it } from 'vitest'
import type { LegacyCoalescing } from './command'
import * as roofs from './handlers/roof-commands'
import * as porches from './handlers/porch-commands'
import { registerRoofCommands } from './handlers/roof-command-handlers'
import { registerPorchCommands } from './handlers/porch-command-handlers'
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

describe('the roof commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(registerRoofCommands)).toEqual(
      [
        roofs.ADD_ROOFS,
        roofs.REMOVE_ROOF,
        roofs.SET_ROOF_EDGE_GUTTERS,
        roofs.SET_ROOF_EDGE_KIND,
        roofs.SET_ROOF_FORM,
        roofs.SET_ROOF_OUTLINE,
        roofs.SET_ROOF_PARAMETERS,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [roofs.ADD_ROOFS]: ReturnType<typeof roofs.addRoofs>
      [roofs.REMOVE_ROOF]: ReturnType<typeof roofs.removeRoof>
      [roofs.SET_ROOF_EDGE_GUTTERS]: ReturnType<typeof roofs.setRoofEdgeGutters>
      [roofs.SET_ROOF_EDGE_KIND]: ReturnType<typeof roofs.setRoofEdgeKinds>
      [roofs.SET_ROOF_FORM]: ReturnType<typeof roofs.setRoofForm>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('keep the merge of repeated edits beside the command of their type', () => {
    expectTypeOf(roofs.setRoofOutline).returns.toEqualTypeOf<
      ProjectCommand<typeof roofs.SET_ROOF_OUTLINE> & LegacyCoalescing
    >()
    expectTypeOf(roofs.setRoofParameters).returns.toEqualTypeOf<
      ProjectCommand<typeof roofs.SET_ROOF_PARAMETERS> & LegacyCoalescing
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR, roofId: 'roof-main', kinds: {} }
    // @ts-expect-error a new roof form sets the parameters together with the edge kinds
    accepted({ type: roofs.SET_ROOF_FORM, params, description: 'Shape' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, roofId: 'roof-main', kinds: { south: 'flat' } } as const
    // @ts-expect-error a roof edge has no such kind
    accepted({ type: roofs.SET_ROOF_EDGE_KIND, params, description: 'Set the kind' })
  })
})

describe('the porch commands', () => {
  it('register by the types of the project map', () => {
    expect(typesRegisteredBy(registerPorchCommands)).toEqual(
      [
        porches.ADD_PORCH,
        porches.REMOVE_PORCH,
        porches.ADD_PORCH_STEPS,
        porches.REMOVE_PORCH_STEPS,
        porches.SET_PORCH_OUTLINE,
        porches.SET_PORCH_PARAMETERS,
        porches.SET_PORCH_ROOF_FORM,
        porches.SET_PORCH_STEPS,
      ].sort(),
    )
  })

  it('come from creators that return the command of their type', () => {
    interface Returned {
      [porches.ADD_PORCH]: ReturnType<typeof porches.addPorch>
      [porches.REMOVE_PORCH]: ReturnType<typeof porches.removePorch>
      [porches.ADD_PORCH_STEPS]: ReturnType<typeof porches.addPorchSteps>
      [porches.REMOVE_PORCH_STEPS]: ReturnType<typeof porches.removePorchSteps>
      [porches.SET_PORCH_ROOF_FORM]: ReturnType<typeof porches.setPorchRoofForm>
    }
    expectTypeOf<Returned>().toEqualTypeOf<CommandsByType<keyof Returned>>()
  })

  it('keep the merge of repeated edits beside the command of their type', () => {
    expectTypeOf(porches.setPorchOutline).returns.toEqualTypeOf<
      ProjectCommand<typeof porches.SET_PORCH_OUTLINE> & LegacyCoalescing
    >()
    expectTypeOf(porches.setPorchOutlineAndSteps).returns.toEqualTypeOf<
      ProjectCommand<typeof porches.SET_PORCH_OUTLINE> & LegacyCoalescing
    >()
    expectTypeOf(porches.setPorchParameters).returns.toEqualTypeOf<
      ProjectCommand<typeof porches.SET_PORCH_PARAMETERS> & LegacyCoalescing
    >()
    expectTypeOf(porches.setPorchSteps).returns.toEqualTypeOf<
      ProjectCommand<typeof porches.SET_PORCH_STEPS> & LegacyCoalescing
    >()
  })

  it('do not compile with a missing parameter', () => {
    const params = { floorId: FLOOR, porchId: 'porch-main' }
    // @ts-expect-error a removal of steps needs the flight
    accepted({ type: porches.REMOVE_PORCH_STEPS, params, description: 'Remove' })
  })

  it('do not compile with a wrong parameter', () => {
    const params = { floorId: FLOOR, porchId: 'porch-main', steps: 3 }
    // @ts-expect-error the steps of a porch are a list of flights
    accepted({ type: porches.SET_PORCH_STEPS, params, description: 'Set the steps' })
  })
})
