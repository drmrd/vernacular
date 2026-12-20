import { describe, expect, it } from 'vitest'
import type { Command, CommandOf } from './command'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import { assignSurfaceTreatment } from './handlers/paint-commands'
import { PAINTED_SURFACE } from './testing/extensions-fixture'
import { fullRegistry, resultOfSample } from './testing/sample-results'
import { schemaFixture } from './testing/schema-fixture'
import { checkCurrentSchema } from '../format/current-schema'
import { colorFromHex } from '../color/color'
import { surfaceKey, tiledImageTreatment } from '../model/paint'
import type { Project } from '../model/types'

const MIX_PAINT_ENTRY = 'test.mix-paint-entry'

interface MixedPaintCommands {
  [MIX_PAINT_ENTRY]: undefined
}

/** Dispatches a command to a fresh copy of the fixture and returns the changed copy. */
function applyToFixture<Map>(
  registry: CommandRegistry<Project, Map>,
  command: (project: Project) => CommandOf<Map> | Command,
): Project {
  const project = structuredClone(schemaFixture())
  new Dispatcher(project, registry).dispatch(command(project))
  return project
}

/** A handler that gives a solid paint entry the field that only a pattern entry defines. */
function registryWithMixedPaintHandler(): CommandRegistry<Project, MixedPaintCommands> {
  return new CommandRegistry<Project, MixedPaintCommands>().register(MIX_PAINT_ENTRY, {
    apply: (project: Project) => {
      const key = surfaceKey(PAINTED_SURFACE)
      const solid = project.paint?.[key]
      const mixed = Object.assign({}, solid, { patternId: 'plain' })
      project.paint = { ...project.paint, [key]: mixed }
    },
  })
}

describe('the schema fixture', () => {
  it('passes the strict check of the current schema', () => {
    expect(checkCurrentSchema(schemaFixture(), 'strict')).toEqual([])
  })
})

describe('the check after a command', () => {
  it('names a paint entry that carries a field of the other variant', () => {
    const result = applyToFixture(registryWithMixedPaintHandler(), () => ({
      type: MIX_PAINT_ENTRY,
      params: undefined,
      description: 'mix a paint entry',
    }))

    const paths = checkCurrentSchema(result, 'strict').map((fault) => fault.path)

    expect(paths.some((path) => path.startsWith('/paint/'))).toBe(true)
  })

  it('runs on the document that a command changed', () => {
    const registry = fullRegistry()

    const changing = registry.types().filter((type) => {
      return JSON.stringify(resultOfSample(registry, type)) !== JSON.stringify(schemaFixture())
    })

    expect(changing.length).toBeGreaterThan(0)
  })
})

describe('the check after assigning a finish', () => {
  it('assigning a tiled-image treatment keeps the document valid', () => {
    const treatment = tiledImageTreatment(
      { scope: 'pack:starter@1.0.0', contentHash: 'hash-lawn' },
      { tint: colorFromHex('#8a9a5b'), rotation: 90 },
    )

    const result = applyToFixture(fullRegistry(), () =>
      assignSurfaceTreatment(PAINTED_SURFACE, treatment),
    )

    expect(result.paint?.[surfaceKey(PAINTED_SURFACE)]).toEqual(treatment)
    expect(checkCurrentSchema(result, 'strict')).toEqual([])
  })
})

describe('every registered command', () => {
  it.each(fullRegistry().types())('%s leaves a document that passes the schema', (type) => {
    const result = resultOfSample(fullRegistry(), type)

    expect(checkCurrentSchema(result, 'strict')).toEqual([])
  })
})
