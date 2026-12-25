import { revisionOfSave } from '../format/codec/revision'
import { checkCurrentSchema } from '../format/current-schema'
import { createEmptyProject, createFloor, CURRENT_SCHEMA_REVISION } from '../model/factories'
import type { Floor, Project } from '../model/types'
import { removeFromKnownObjects } from '../repairs/known-walk'
import { undefinedKeysOf } from '../repairs/undefined-fields'
import type { ClipboardSnapshot, ClipboardSource } from './clipboard'

export type PreparedPaste =
  | {
      readonly ok: true
      readonly snapshot: ClipboardSnapshot
      /** How many fields that this build does not know were left out. */
      readonly droppedFields: number
    }
  | { readonly ok: false; readonly reason: 'other-version' | 'not-valid' }

/** What a copy records of its project: the schema version, and the revision a save would write. */
export function clipboardSourceOf(project: Project): ClipboardSource {
  return {
    schemaVersion: project.meta.schemaVersion,
    schemaRevision: revisionOfSave(project),
  }
}

/**
 * Unknown fields stay only from a known source above this build's revision, into a project at that
 * revision or a higher one. In any other case a build would refuse the saved project (ADR-0325).
 */
function keepsUnknownFields(source: ClipboardSource | undefined, target: Project): boolean {
  return (
    source !== undefined &&
    source.schemaRevision > CURRENT_SCHEMA_REVISION &&
    revisionOfSave(target) >= source.schemaRevision
  )
}

/**
 * The copied entities on the one floor of an otherwise empty project. It holds nothing of the
 * target, so a fault of the target does not refuse a paste.
 */
function projectHolding({ walls, openings, dimensions, bays }: ClipboardSnapshot): Project {
  const project = createEmptyProject({
    name: 'Paste',
    units: 'metric',
    period: 'unknown',
    appVersion: '0.0.0',
  })
  const floor: Floor = { ...createFloor('Paste', { id: 'paste' }), walls, openings, dimensions }
  return { ...project, floors: [bays === undefined ? floor : { ...floor, bays }] }
}

/**
 * Makes a copy fit the project that receives it: leaves out the fields that this build does not
 * know where the project may not hold them, and refuses entities of another schema version or that
 * the format does not allow. The input is not changed.
 */
export function preparePaste(snapshot: ClipboardSnapshot, target: Project): PreparedPaste {
  const { source } = snapshot
  if (source !== undefined && source.schemaVersion !== target.meta.schemaVersion) {
    return { ok: false, reason: 'other-version' }
  }
  const copied = projectHolding(snapshot)
  const keeps = keepsUnknownFields(source, target)
  const { document, removed } = keeps
    ? { document: copied, removed: [] }
    : removeFromKnownObjects(copied, undefinedKeysOf)
  if (checkCurrentSchema(document, keeps ? 'tolerant' : 'strict').length > 0) {
    return { ok: false, reason: 'not-valid' }
  }
  const [floor] = (document as Project).floors
  const { walls, openings, dimensions, bays } = floor as Floor
  const entities = { walls, openings, dimensions }
  return {
    ok: true,
    snapshot: { ...snapshot, ...entities, ...(bays === undefined ? {} : { bays }) },
    droppedFields: removed.length,
  }
}
