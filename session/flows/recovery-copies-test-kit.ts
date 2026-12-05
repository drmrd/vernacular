import type { RecoveryCopy } from '../../storage'
import type { SessionPorts } from '../ports'
import { listRecoveryCopies } from './recovery-copies'

/**
 * Test support: the listed recovery copies of a stored project.
 */

/** The name that the copy of the project `a` has when it opens as a new project. */
export const RECOVERY_COPY_NAME = 'Alder Street Cottage (recovery copy)'

/** The name of a rolling snapshot in the autosave folder of a project. */
export const SNAPSHOT_PATH = '.house-autosave/snapshot-1764000000000.json'

/** The listed copy of the project `id` at `path`. Throws when the listing does not hold it. */
export async function listedCopy(
  ports: SessionPorts,
  id: string,
  path: string,
): Promise<RecoveryCopy> {
  const result = await listRecoveryCopies(ports, id)
  if (!result.ok) throw new Error(`Expected a listing: ${JSON.stringify(result.failure)}`)
  const copy = result.copies.find((candidate) => candidate.path === path)
  if (copy === undefined) throw new Error(`Expected a listed copy at ${path}`)
  return copy
}

/** The listed copy of the project `id` that was kept as `kind`. Throws when there is none. */
export async function listedCopyOfKind(
  ports: SessionPorts,
  id: string,
  kind: RecoveryCopy['kind'],
): Promise<RecoveryCopy> {
  const result = await listRecoveryCopies(ports, id)
  if (!result.ok) throw new Error(`Expected a listing: ${JSON.stringify(result.failure)}`)
  const copy = result.copies.find((candidate) => candidate.kind === kind)
  if (copy === undefined) throw new Error(`Expected a listed copy of kind ${kind}`)
  return copy
}
