import { describe, expect, expectTypeOf, it } from 'vitest'
import type { CommandHandler } from './command'
import { CommandRegistry, type CommandRegistrar } from './command-registry'
import {
  REMOVE_FLOOR,
  RENAME_FLOOR,
  type RemoveFloorParams,
  type RenameFloorParams,
} from './handlers/project-commands'
import type { ProjectCommandMap } from './project-command-map'
import type { Project } from '../model/types'

interface Box {
  value: number
}

interface BoxCommands {
  set: number
  add: number
  label: string
}

const setHandler: CommandHandler<Box, number> = {
  apply(state, params) {
    state.value = params
  },
}

describe('CommandRegistry', () => {
  it('returns the handler registered for a type', () => {
    const registry = new CommandRegistry<Box, BoxCommands>().register('set', setHandler)

    expect(registry.handlerFor('set')).toBe(setHandler)
  })

  it('keeps only the newer handler of a type that is registered again', () => {
    const newer: CommandHandler<Box, number> = { apply() {} }
    const registry = new CommandRegistry<Box, BoxCommands>()
      .register('set', setHandler)
      .register('set', newer)

    expect(registry.handlerFor('set')).toBe(newer)
  })

  it('returns undefined for a type of the map that has no handler', () => {
    expect(new CommandRegistry<Box, BoxCommands>().handlerFor('set')).toBeUndefined()
  })

  it('lists the registered types in registration order, each once', () => {
    const registry = new CommandRegistry<Box, BoxCommands>()
      .register('label', { apply() {} })
      .register('add', setHandler)
      .register('label', { apply() {} })
      .register('set', setHandler)

    expect(registry.types()).toEqual(['label', 'add', 'set'])
  })

  it('has no way past the types of its map', () => {
    const registry = new CommandRegistry<Box, BoxCommands>()

    expect('registerUntyped' in registry).toBe(false)
    expect('handlerForUntyped' in registry).toBe(false)
    expectTypeOf<keyof typeof registry>().toEqualTypeOf<'register' | 'handlerFor' | 'types'>()
  })
})

describe('the types of CommandRegistry', () => {
  const registry = new CommandRegistry<Box, BoxCommands>()

  it('does not register a type the map lacks', () => {
    // @ts-expect-error no box command has this type
    registry.register('missing', setHandler)
  })

  it('does not register a handler for the parameters of another type', () => {
    // @ts-expect-error the label command carries a string and this handler takes a number
    registry.register('label', setHandler)
  })

  it('does not register a handler that needs a parameter its type does not carry', () => {
    const floors = new CommandRegistry<Project, ProjectCommandMap>()
    const registrar: CommandRegistrar<Project, ProjectCommandMap> = floors
    const renamer: CommandHandler<Project, RenameFloorParams> = { apply() {} }

    // @ts-expect-error the command that removes a floor carries no name
    floors.register(REMOVE_FLOOR, renamer)
    // @ts-expect-error a registrar refuses it too
    registrar.register(REMOVE_FLOOR, renamer)
  })

  it('registers a handler that needs fewer parameters than its type carries', () => {
    const floors = new CommandRegistry<Project, ProjectCommandMap>()
    const remover: CommandHandler<Project, RemoveFloorParams> = { apply() {} }

    floors.register(RENAME_FLOOR, remover)

    expect(floors.handlerFor(RENAME_FLOOR)).toBe(remover)
  })

  it('does not look up a type the map lacks', () => {
    // @ts-expect-error no box command has this type
    registry.handlerFor('missing')
  })

  it('gives the handler and the list of types by the map', () => {
    expectTypeOf(registry.handlerFor('label')).toEqualTypeOf<
      CommandHandler<Box, string> | undefined
    >()
    expectTypeOf(registry.types()).toEqualTypeOf<(keyof BoxCommands)[]>()
  })

  it('serves as the registrar of a part of its map', () => {
    expectTypeOf(registry).toExtend<CommandRegistrar<Box, Pick<BoxCommands, 'set'>>>()
  })
})
