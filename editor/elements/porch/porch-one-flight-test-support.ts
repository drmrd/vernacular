import { startingFlightPlace, withNewPorchSteps, type Porch } from '../../../core'

/** The porch with exactly one flight of steps, at the place "Add steps" starts from. */
export function withOneFlight(porch: Porch): Porch {
  const bare = { ...porch, steps: [] }
  const place = startingFlightPlace(bare)
  const steps = place === undefined ? undefined : withNewPorchSteps(bare, place)
  if (steps === undefined) throw new Error('The porch has no room for a flight of steps')
  return { ...bare, steps }
}
