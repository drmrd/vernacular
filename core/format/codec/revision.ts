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

/** A revision above this build's is read tolerantly (a newer build wrote it); any other strictly. */
export function checkModeFor(revision: number): SchemaMode {
  return revision > CURRENT_SCHEMA_REVISION ? 'tolerant' : 'strict'
}

/** Whether this build opens a document at the revision, with the fields that the document holds. */
export function fitsFormatAt(revision: number, document: unknown): boolean {
  return checkCurrentSchema(document, checkModeFor(revision)).length === 0
}
