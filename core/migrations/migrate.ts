import type { Project, ProjectMeta } from '../model/types'
import { CURRENT_SCHEMA_VERSION } from '../model/factories'
import { SCHEMA_MIGRATIONS } from './schema'
import { REGISTRY_MIGRATIONS } from './registries'
import {
  MalformedProjectError,
  MigrationFailedError,
  UnsupportedSchemaVersionError,
  type ProjectShape,
  type SchemaMigration,
  type RegistryMigration,
} from './types'

export interface MigrateOptions {
  schemaMigrations?: readonly SchemaMigration[]
  /** Per-registry migrations applied after the schema chain completes. */
  registryMigrations?: readonly RegistryMigration[]
  targetVersion?: number
}

/** The version a migration brings a document to: the option when given, else the current one. */
export function targetVersionOf(options: MigrateOptions = {}): number {
  return options.targetVersion ?? CURRENT_SCHEMA_VERSION
}

function readSchemaVersion(raw: unknown): number {
  if (typeof raw !== 'object' || raw === null) {
    throw new MalformedProjectError()
  }
  const meta = (raw as { meta?: unknown }).meta
  if (typeof meta !== 'object' || meta === null) {
    throw new MalformedProjectError()
  }
  const schemaVersion = (meta as { schemaVersion?: unknown }).schemaVersion
  if (typeof schemaVersion !== 'number' || Number.isNaN(schemaVersion)) {
    throw new MalformedProjectError()
  }
  return schemaVersion
}

/** The version a document records for a registry; 0 when it does not name the registry. */
function registryVersionOf(meta: unknown, registry: string): number {
  const { registryVersions } = meta as { registryVersions?: Record<string, number> | null }
  return registryVersions?.[registry] ?? 0
}

function withRegistryVersion<Meta extends object>(
  meta: Meta,
  registry: string,
  version: number,
): Meta {
  const { registryVersions } = meta as { registryVersions?: Record<string, number> }
  return { ...meta, registryVersions: { ...registryVersions, [registry]: version } }
}

function findRegistryMigration(
  migrations: readonly RegistryMigration[],
  registry: string,
  version: number,
): RegistryMigration | undefined {
  return migrations.find(
    (candidate) => candidate.registry === registry && candidate.from === version,
  )
}

function applyRegistryMigrations(
  project: ProjectShape,
  migrations: readonly RegistryMigration[],
): ProjectShape {
  let working = project
  for (const registry of new Set(migrations.map((migration) => migration.registry))) {
    let version = registryVersionOf(project.meta, registry)
    let migration = findRegistryMigration(migrations, registry, version)
    while (migration !== undefined) {
      working = migration.migrate(working)
      version += 1
      const meta = working.meta as Record<string, unknown>
      working = { ...working, meta: withRegistryVersion(meta, registry, version) }
      migration = findRegistryMigration(migrations, registry, version)
    }
  }
  return working
}

/**
 * Whether `migrateProject` with the same options would change the document: its schema version is
 * below the target, or a registry has a step from its stored version. Answers false for a version
 * above the target, where `migrateProject` throws instead. Both functions read the same two lists
 * the same way: a registry that `meta.registryVersions` does not name is at version 0. Throws
 * `MalformedProjectError` when the document has no numeric schema version.
 */
export function isMigrationPending(raw: unknown, options: MigrateOptions = {}): boolean {
  const target = targetVersionOf(options)
  const schemaVersion = readSchemaVersion(raw)
  if (schemaVersion !== target) return schemaVersion < target
  const { meta } = raw as ProjectShape
  const migrations = options.registryMigrations ?? REGISTRY_MIGRATIONS
  return migrations.some(({ registry, from }) => from === registryVersionOf(meta, registry))
}

/**
 * The meta with each registry that has a step recorded at its current version, which is one above
 * its highest step. A recorded version above that stays.
 */
export function withCurrentRegistryVersions(
  meta: ProjectMeta,
  options: MigrateOptions = {},
): ProjectMeta {
  const migrations = options.registryMigrations ?? REGISTRY_MIGRATIONS
  return migrations.reduce(
    (current, { registry, from }) =>
      withRegistryVersion(
        current,
        registry,
        Math.max(registryVersionOf(current, registry), from + 1),
      ),
    meta,
  )
}

export function migrateProject(raw: unknown, options: MigrateOptions = {}): Project {
  const target = targetVersionOf(options)
  const schemaVersion = readSchemaVersion(raw)
  if (schemaVersion > target) {
    throw new UnsupportedSchemaVersionError(schemaVersion, target)
  }

  const schemaMigrations = options.schemaMigrations ?? SCHEMA_MIGRATIONS
  let working = structuredClone(raw) as ProjectShape

  let current = schemaVersion
  while (current < target) {
    const migration = schemaMigrations.find((candidate) => candidate.from === current)
    if (migration === undefined) {
      throw new MigrationFailedError(current)
    }
    working = migration.migrate(working)
    const meta = working.meta as Record<string, unknown>
    working = { ...working, meta: { ...meta, schemaVersion: current + 1 } }
    current += 1
  }

  const registryMigrations = options.registryMigrations ?? REGISTRY_MIGRATIONS
  working = applyRegistryMigrations(working, registryMigrations)

  return working as unknown as Project
}
