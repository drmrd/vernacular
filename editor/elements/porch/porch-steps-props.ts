import {
  addPorchSteps,
  porchFlights,
  porchLevels,
  removePorchSteps,
  resolveGradeElevation,
  setPorchSteps,
  type ProjectCommand,
  type Floor,
  type Porch,
  type PorchSteps,
  type Project,
  type UnitSystem,
  acceptedPorch,
  withNewPorchSteps,
  woundStoredPorch,
} from '../../../core'
import type { PressRefusal } from '../use-press-refusal'
import type { PorchStepsListProps } from './porch-steps-list'
import type { StepsPlacement } from './use-steps-placement'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'

export interface PorchStepsWiring {
  floor: Floor
  porch: Porch
  units: UnitSystem
  site: Project['site']
  /**
   * Sends the command through `apply`, the live edit of a field, clears the refusal unless a rule
   * refuses the command, and returns the outcome to the field.
   */
  commit: (command: ProjectCommand, apply: ApplyCommand) => CommitOutcome
  /** Dispatches and keeps the sentence of a refusal. `onApplied` runs only without a refusal. */
  press: PressRefusal['press']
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
  // A hidden plan has no live region, so nothing is said there.
  const addFlight = (flight: PorchSteps) =>
    press(addPorchSteps(floor.id, porch.id, flight), {
      onApplied: placement?.arm ? placement.finish : undefined,
    })
  return {
    porch,
    units,
    northBearing: site?.northBearing,
    noRisers: hasNoRisers(porch, floor, site),
    canAdd: newFlight !== undefined,
    onCommitSteps: (steps, apply) => commit(setPorchSteps(floor.id, porch.id, steps), apply),
    onRemove: (stepsId) => press(removePorchSteps(floor.id, porch.id, stepsId)),
    onAdd: () => newFlight && addFlight(newFlight),
    onArmPlacement: placement?.arm,
  }
}
