import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../model/factories'
import { isMigrationPending, migrateProject } from './migrate'
import type { RegistryMigration } from './types'

const STEP_FROM_ZERO: RegistryMigration[] = [
  { registry: 'finishes', from: 0, migrate: (project) => ({ ...project, stepRan: true }) },
]

/** A current document that says nothing of the registry `finishes`, which puts it at version 0. */
describe.each([
  ['that names no registry', { registryVersions: {} }, { finishes: 1 }],
  ['without registryVersions', {}, { finishes: 1 }],
  [
    'that names only another registry',
    { registryVersions: { periods: 1 } },
    { periods: 1, finishes: 1 },
  ],
])('a current document %s, when a registry has a step from 0', (_case, registries, recorded) => {
  const document = { meta: { schemaVersion: CURRENT_SCHEMA_VERSION, ...registries } }

  it('has a migration pending', () => {
    expect(isMigrationPending(document, { registryMigrations: STEP_FROM_ZERO })).toBe(true)
  })

  it('runs the step and records the version it reaches', () => {
    const migrated = migrateProject(document, { registryMigrations: STEP_FROM_ZERO })

    expect(migrated).toMatchObject({ stepRan: true })
    expect(migrated.meta.registryVersions).toEqual(recorded)
  })
})
