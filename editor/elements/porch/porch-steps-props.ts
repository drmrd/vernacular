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
  type Project,
  type UnitSystem,
  acceptedPorch,
  withNewPorchSteps,
  woundStoredPorch,
} from '../../../core'
import type { ToolId } from '../../tools/active-tool-context'
import type { PorchStepsListProps } from './porch-steps-list'
import { PLACE_PORCH_STEPS_TOOL_ID } from './porch-steps-tool'

export interface PorchStepsWiring {
  floor: Floor
  porch: Porch
  units: UnitSystem
  site: Project['site']
  /** Dispatches, clears the refusal, and throws a refusal to the field. */
  commit: (command: Command) => void
  press: (command: Command) => void
  /** Absent where no tool can be armed, as in a story of the inspector alone. */
  setTool?: ((tool: ToolId) => void) | undefined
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
  setTool,
}: PorchStepsWiring): PorchStepsListProps {
  const porch = acceptedPorch(storedPorch) ?? woundStoredPorch(storedPorch)
  const newFlight = withNewPorchSteps(porch)?.at(-1)
  return {
    porch,
    units,
    northBearing: site?.northBearing,
    noRisers: hasNoRisers(porch, floor, site),
    canAdd: newFlight !== undefined,
    onCommitSteps: (steps) => commit(setPorchSteps(floor.id, porch.id, steps)),
    onRemove: (stepsId) => press(removePorchSteps(floor.id, porch.id, stepsId)),
    onAdd: () => newFlight && press(addPorchSteps(floor.id, porch.id, newFlight)),
    onArmPlacement: setTool && (() => setTool(PLACE_PORCH_STEPS_TOOL_ID)),
  }
}
