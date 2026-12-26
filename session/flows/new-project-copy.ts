import type { Project } from '../../core'
import { copyImportedAssets, neededAssetHashes, newProjectId } from '../../storage'
import type { AssetCache, PackSupplies } from '../../storage'
import { findDocumentStore } from '../handle/find-document-store'
import type { DocumentHandle } from '../handle/handle-types'
import type { SessionPorts } from '../ports'
import type { SwitchFailure } from './flow-result'
import { requestFor } from './open-recent'
import { switchProject } from './switch-project'

/** A project to open as a new workspace project, with where the assets that it needs come from. */
export interface NewProjectCopy {
  readonly project: Project
  /** True when the read of the source gave a floor a new id, so the new handle says so. */
  readonly floorIdsReplaced?: boolean | undefined
  /** Whether an installed pack supplies a `pack:` reference. With none, no pack does. */
  readonly packSupplies?: PackSupplies | undefined
  /** The assets that the source holds of the needed ones. Read after the switch. */
  readonly supplied: (needed: readonly string[]) => Promise<ReadonlyMap<string, Uint8Array>>
}

/** The assets that a project opened as a new one lacks. */
export interface LackingAssets {
  readonly missingAssets: readonly string[]
  /** Those of the missing assets that the source supplied and the pool did not take. */
  readonly unstoredAssets: readonly string[]
}

/** The new project now open with the needed assets that its pool lacks, or why nothing changed. */
export type NewProjectResult =
  | (LackingAssets & {
      readonly ok: true
      readonly handle: DocumentHandle
      /** True when the first save of the new project was stored. */
      readonly stored: boolean
    })
  | { readonly ok: false; readonly failure: SwitchFailure }

/**
 * The pool of the new project. A pool that cannot be reached does not fail the open: the copy
 * still opens, and every needed asset shows as missing.
 */
function poolOf(ports: SessionPorts, id: string): AssetCache | undefined {
  try {
    return ports.workspace.assets(id)
  } catch (error) {
    console.error('The asset pool of the new project cannot be reached; no asset is copied.', error)
    return undefined
  }
}

/**
 * The needed assets that the pool of a stored project holds, for a copy to take along. A workspace
 * project shares the workspace pool, so it supplies none. An asset that cannot be read is left out.
 */
export async function assetsOfFolder(
  ports: SessionPorts,
  id: string,
  needed: readonly string[],
): Promise<ReadonlyMap<string, Uint8Array>> {
  const supplied = new Map<string, Uint8Array>()
  const request = await requestFor(ports, id)
  if (request.location.kind === 'workspace') {
    return supplied
  }
  const found = await findDocumentStore(ports, request)
  if (!found.ok) {
    return supplied
  }
  for (const hash of needed) {
    try {
      const bytes = await found.store.assets(id).get(hash)
      if (bytes !== undefined) {
        supplied.set(hash, bytes)
      }
    } catch (error) {
      console.warn('An asset of the folder project could not be read.', hash, error)
    }
  }
  return supplied
}

/**
 * Opens the project as a new workspace project. The switch flushes and closes the current project;
 * then the needed assets that the source holds go into the pool, and the copy is saved at once, so
 * the pool has the assets before the stored document refers to them. Nothing is written before the
 * switch. The result holds the handle whatever that save's outcome; a failed save shows in the save
 * status.
 */
export async function openAsNewProject(
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  copy: NewProjectCopy,
): Promise<NewProjectResult> {
  const { project } = copy
  const id = newProjectId([])
  const switched = await switchProject(ports, current, {
    id,
    location: { kind: 'workspace' },
    create: () => project,
    floorIdsReplaced: copy.floorIdsReplaced,
  })
  if (!switched.ok) {
    return switched
  }
  const needed = neededAssetHashes(project, copy.packSupplies)
  const assets = await copy.supplied(needed)
  const pool = poolOf(ports, id)
  const lacked =
    pool === undefined
      ? { notSupplied: needed, notStored: [] }
      : await copyImportedAssets(pool, assets, needed)
  const saved = await switched.handle.save()
  return {
    ok: true,
    handle: switched.handle,
    missingAssets: [...lacked.notSupplied, ...lacked.notStored],
    unstoredAssets: lacked.notStored,
    stored: saved.ok,
  }
}
