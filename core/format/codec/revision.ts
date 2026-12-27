import { CURRENT_SCHEMA_REVISION } from '../../model/factories'
import type { Project } from '../../model/types'
import { checkCurrentSchema, type SchemaMode } from '../current-schema'
import { isInteger } from './json-values'

/** The revision of a document that stores none, or none that is an integer of zero or more. */
const UNREADABLE_REVISION = 0

/**
 * The stored `meta.schemaRevision` when it is an integer of zero or more; the unreadable revision
 * otherwise, as for the schema, which publishes a revision as a non-negative integer.
 */
export function readRevision(document: Project): number {
  const revision = document.meta.schemaRevision
  return isInteger(revision) && revision >= UNREADABLE_REVISION ? revision : UNREADABLE_REVISION
}

/** The revision that a save of the project writes: its own or this build's, whichever is higher. */
export function revisionOfSave(project: Project): number {
  return Math.max(readRevision(project), CURRENT_SCHEMA_REVISION)
}

/** Whether a newer build saved the project: its stored revision is above this build's. */
export function isSavedByNewerBuild(project: Project): boolean {
  return readRevision(project) > CURRENT_SCHEMA_REVISION
}

/** A revision above this build's is read tolerantly (a newer build wrote it); any other strictly. */
export function checkModeFor(revision: number): SchemaMode {
  return revision > CURRENT_SCHEMA_REVISION ? 'tolerant' : 'strict'
}

/** Whether the current schema allows the document in the given mode. */
export function fitsFormat(document: unknown, mode: SchemaMode): boolean {
  return checkCurrentSchema(document, mode).length === 0
}
