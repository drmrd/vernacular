import {
  porchFlights,
  porchLevels,
  removePorchSteps,
  setPorchSteps,
  type ProjectCommand,
  type Floor,
  type Porch,
  type Project,
  type UnitSystem,
  acceptedPorch,
  solidInTheWayOfNewSteps,
  startingFlightPlace,
  type PorchContext,
  woundStoredPorch,
} from '../../../core'
import type { PorchStepsListProps } from './porch-steps-list'
import { noRoomBesideHouseSentence } from './porch-tool-messages'
import type { StepsPlacement } from './use-steps-placement'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'

export interface PorchStepsWiring {
  floor: Floor
  porch: Porch
  units: UnitSystem
  site: Project['site']
  /** What stands around the porch, which decides where a new flight has room. */
  context: PorchContext
  /**
   * Sends the command through `apply`, the live edit of a field, clears the refusal unless a rule
   * refuses the command, and returns the outcome to the field.
   */
  commit: (command: ProjectCommand, apply: ApplyCommand) => CommitOutcome
  /** Dispatches and keeps the sentence of a refusal. */
  press: (command: ProjectCommand) => void
  /** Absent in a list on its own, with no plan to place steps on. */
  placement?: StepsPlacement
}

function riserHeightOf(porch: Porch, context: PorchContext): number | undefined {
  const levels = porchLevels(porch, context)
  return porchFlights(porch, levels).find((flight) => flight.treads.length > 0)?.riserHeight
}

export function porchStepsListProps({
  floor,
  porch: storedPorch,
  units,
  site,
  context,
  commit,
  press,
  placement,
}: PorchStepsWiring): PorchStepsListProps {
  const porch = acceptedPorch(storedPorch) ?? woundStoredPorch(storedPorch)
  const blocking = solidInTheWayOfNewSteps(porch, context)
  return {
    porch,
    units,
    northBearing: site?.northBearing,
    context,
    riserHeight: riserHeightOf(porch, context),
    canAdd: startingFlightPlace(porch, context) !== undefined,
    noRoomReason: blocking && noRoomBesideHouseSentence(blocking.kind),
    onCommitSteps: (steps, apply) => commit(setPorchSteps(floor.id, porch.id, steps), apply),
    onPressSteps: (steps) => press(setPorchSteps(floor.id, porch.id, steps)),
    onRemove: (stepsId) => press(removePorchSteps(floor.id, porch.id, stepsId)),
    onArmPlacement: placement?.arm,
    onArmFromKeyboard: placement?.armFromKeyboard,
    placementArmed: placement?.armed,
  }
}
