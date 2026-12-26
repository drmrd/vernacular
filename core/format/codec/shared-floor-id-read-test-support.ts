import { planFileBytes } from '../../model/shared-floor-id-test-support'
import type { Project } from '../../model/types'
import { decodeDocument } from './decode-document'

/** The project that a reader gets from the file. Throws when the file does not open. */
export function projectRead(stored: Project): Project {
  const result = decodeDocument(planFileBytes(stored))
  if (!result.ok) throw new Error(`Expected a project: ${JSON.stringify(result.failure)}`)
  return result.value.project
}
