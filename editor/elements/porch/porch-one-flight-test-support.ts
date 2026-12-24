import type { Porch } from '../../../core'
import { withStartingFlight } from '../../../core/porch/porch-samples-test-support'

/** The porch with exactly one flight of steps, at the place "Add steps" starts from. */
export function withOneFlight(porch: Porch): Porch {
  const bare = { ...porch, steps: [] }
  const steps = withStartingFlight(bare)
  if (steps === undefined) throw new Error('The porch has no room for a flight of steps')
  return { ...bare, steps }
}
