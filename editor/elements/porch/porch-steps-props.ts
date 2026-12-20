import {
  addPorchSteps,
  porchFlights,
  porchLevels,
  removePorchSteps,
  resolveGradeElevation,
  setPorchSteps,
  type Command,
  type Floor,
  type Porch,
  type PorchSteps,
  type Project,
  type UnitSystem,
  acceptedPorch,
  withNewPorchSteps,
  woundStoredPorch,
} from '../../../core'
import type { PorchStepsListProps } from './porch-steps-list'
import type { StepsPlacement } from './use-steps-placement'

export interface PorchStepsWiring {
  floor: Floor
  porch: Porch
  units: UnitSystem
  site: Project['site']
  /** Dispatches, clears the refusal, and throws a refusal to the field. */
  commit: (command: Command) => void
  /** Dispatches and keeps the sentence of a refusal. `onApplied` runs only without a refusal. */
  press: (command: Command, onApplied?: () => void) => void
  /** Absent in a list on its own, with no plan to place steps on. */
  placement?: StepsPlacement
}

function hasNoRisers(porch: Porch, floor: Floor, site: Project['site']): boolean {
  const levels = porchLevels(porch, { floor, gradeElevation: resolveGradeElevation(site) })
  return porchFlights(porch, levels).some((flight) => flight.riserCount === 0)
}

export function porchStepsListProps({
  floor,
  porch: storedPorch,
  units,
  site,
  commit,
  press,
  placement,
}: PorchStepsWiring): PorchStepsListProps {
  const porch = acceptedPorch(storedPorch) ?? woundStoredPorch(storedPorch)
  const newFlight = withNewPorchSteps(porch)?.at(-1)
  const addFlight = (flight: PorchSteps) => {
    const command = addPorchSteps(floor.id, porch.id, flight)
    // A hidden plan has no live region, so nothing is said there.
    if (placement?.arm) press(command, placement.finish)
    else press(command)
  }
  return {
    porch,
    units,
    northBearing: site?.northBearing,
    noRisers: hasNoRisers(porch, floor, site),
    canAdd: newFlight !== undefined,
    onCommitSteps: (steps) => commit(setPorchSteps(floor.id, porch.id, steps)),
    onRemove: (stepsId) => press(removePorchSteps(floor.id, porch.id, stepsId)),
    onAdd: () => newFlight && addFlight(newFlight),
    onArmPlacement: placement?.arm,
  }
}
