import { describe, expect, expectTypeOf, it } from 'vitest'
import type * as core from '../index'
import type * as commands from './command'
import type { CommandOf } from './command'

const DIM_LAMP = 'lamp/dim'
const RENAME_LAMP = 'lamp/rename'

interface LampCommands {
  [DIM_LAMP]: { percent: number }
  [RENAME_LAMP]: { name: string }
}

type LampCommand = CommandOf<LampCommands>

/** Gives the command back. A command the map does not allow fails to compile at the call. */
function accepted(command: LampCommand): LampCommand {
  return command
}

/** Reads a parameter that only one type of command has, which compiles when `type` narrows `params`. */
function labelOf(command: LampCommand): string {
  return command.type === DIM_LAMP
    ? `${command.params.percent.toFixed(0)} percent`
    : command.params.name.toUpperCase()
}

describe('a command of a map', () => {
  it('narrows its parameters by its type', () => {
    expect(labelOf({ type: DIM_LAMP, params: { percent: 40 }, description: 'Dim' })).toBe(
      '40 percent',
    )
    expect(labelOf({ type: RENAME_LAMP, params: { name: 'Desk' }, description: 'Name' })).toBe(
      'DESK',
    )
  })

  it('is plain data with the type, the parameters of that type, and a description', () => {
    expectTypeOf<CommandOf<LampCommands, typeof RENAME_LAMP>>().toEqualTypeOf<{
      readonly type: typeof RENAME_LAMP
      readonly params: { name: string }
      readonly description: string
    }>()
  })

  it('does not compile with a wrong parameter', () => {
    // @ts-expect-error the percentage is a number
    accepted({ type: DIM_LAMP, params: { percent: 'half' }, description: 'Dim' })
  })

  it('does not compile with a missing parameter', () => {
    // @ts-expect-error a dim command needs a percentage
    accepted({ type: DIM_LAMP, params: {}, description: 'Dim' })
  })

  it('does not compile with the parameters of another type', () => {
    // @ts-expect-error a rename command carries a name
    accepted({ type: RENAME_LAMP, params: { percent: 40 }, description: 'Rename' })
  })

  it('does not compile with a type the map lacks', () => {
    // @ts-expect-error no lamp command has this type
    accepted({ type: 'lamp/break', params: { percent: 40 }, description: 'Break' })
  })
})

describe('a command without a map', () => {
  it('does not exist in the command layer', () => {
    // @ts-expect-error every command belongs to a map
    expectTypeOf<commands.Command>()
  })

  it('does not exist for the other layers', () => {
    // @ts-expect-error every command belongs to a map
    expectTypeOf<core.Command>()
  })
})

describe('the type of a command that carries a merge member', () => {
  it('has no type in the command layer', () => {
    // @ts-expect-error a command is plain data, so no type carries a merge member
    expectTypeOf<commands.LegacyCoalescing>()
  })

  it('has no type for the other layers', () => {
    // @ts-expect-error a command is plain data, so no type carries a merge member
    expectTypeOf<core.LegacyCoalescing>()
  })
})
