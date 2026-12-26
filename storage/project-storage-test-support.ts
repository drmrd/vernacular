/** Test support: the project that the tests of the project storage save. */

import type { Project } from '../core'
import { createEmptyProject } from '../core'

export function projectNamed(name: string): Project {
  return createEmptyProject({ name, units: 'imperial', period: 'modern', appVersion: '0.0.0' })
}
