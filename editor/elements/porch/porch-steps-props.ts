import {
  porchFlights,
  porchLevels,
  resolveGradeElevation,
  setPorchSteps,
  type Command,
  type Floor,
  type Porch,
  type Project,
  type UnitSystem,
} from '../../../core'
import type { PorchStepsListProps } from './porch-steps-list'

export interface PorchStepsWiring {
  floor: Floor
  porch: Porch
  units: UnitSystem
  site: Project['site']
  /** Dispatches, clears the refusal, and throws a refusal to the field. */
  commit: (command: Command) => void
  press: (command: Command) => void
  clear: () => void
}

function hasNoRisers(porch: Porch, floor: Floor, site: Project['site']): boolean {
  const levels = porchLevels(porch, { floor, gradeElevation: resolveGradeElevation(site) })
  return porchFlights(porch, levels).some((flight) => flight.riserCount === 0)
}

export function porchStepsListProps({
  floor,
  porch,
  units,
  site,
  commit,
  clear,
}: PorchStepsWiring): PorchStepsListProps {
  return {
    porch,
    units,
    northBearing: site?.northBearing,
    noRisers: hasNoRisers(porch, floor, site),
    canAdd: true,
    onCommitSteps: (steps) => commit(setPorchSteps(floor.id, porch.id, steps)),
    onRemove: clear,
    onAdd: clear,
  }
}
