import { useState, type ReactElement } from 'react'
import {
  asNewUndoStep,
  formatArea,
  porchArea,
  porchPlateHeight,
  type ProjectCommand,
  type Floor,
  type Porch,
  type PorchEdge,
  type PorchParameters,
  type Project,
  preferencesForUnits,
  setPorchOutline,
  setPorchParameters,
  type UnitSystem,
} from '../../../core'
import { Stack } from '../../design-system'
import { focusSelectedProxy } from '../../plan/focus-selected-proxy'
import { lengthRejectionMessage } from '../../plan/length-rejection-message'
import { usePlanShown } from '../../viewport/view-mode'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import { AddPorchPartButton } from './add-porch-part-button'
import { PorchDeckFields } from './porch-deck-fields'
import type { PorchPartProps } from './porch-part-props'
import { PorchRefusalNotice } from './porch-refusal-notice'
import { PorchRailingGroup } from './porch-railing-group'
import { PorchRoofGroup } from './porch-roof-group'
import { ADD_PORCH_ARM_TOOL_ID } from './porch-arm-tool'
import { PorchStepsList } from './porch-steps-list'
import { porchStepsListProps } from './porch-steps-props'
import { PorchSupportsGroup } from './porch-supports-group'
import { useArmPorchTool } from './use-arm-porch-tool'
import { useStepsPlacement } from './use-steps-placement'

function hostedPorch({ element, nodes, activeFloorId, project }: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined) return undefined
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const porch = floor?.porches?.find((candidate) => candidate.id === element.id)
  if (floor === undefined || porch === undefined) return undefined
  return { floor, porch }
}

const UNAPPLIED_PRESS_MESSAGE = 'That change could not be applied.'

interface PressRefusal {
  refusal: string | null
  commit: (command: ProjectCommand) => void
  press: (command: ProjectCommand, onApplied?: () => void) => void
}

interface RefusedPress {
  message: string
  floor: Floor
  porch: Porch
}

/**
 * A commit throws a refusal back to its field. A press keeps the rule's sentence instead, for the
 * floor and porch records it was refused on: any change of either, undo and redo included, ends it.
 */
function usePressRefusal(
  dispatch: (command: ProjectCommand) => void,
  floor: Floor,
  porch: Porch,
): PressRefusal {
  const [refused, setRefused] = useState<RefusedPress | null>(null)
  const stands = refused !== null && refused.floor === floor && refused.porch === porch
  if (refused !== null && !stands) setRefused(null)
  const commit = (command: ProjectCommand) => {
    dispatch(command)
    setRefused(null)
  }
  const press = (command: ProjectCommand, onApplied?: () => void) => {
    try {
      commit(command)
    } catch (error) {
      setRefused({ message: lengthRejectionMessage(error, UNAPPLIED_PRESS_MESSAGE), floor, porch })
      return
    }
    onApplied?.()
  }
  return { refusal: stands ? refused.message : null, commit, press }
}

/**
 * Arms the placement of an arm on the plan. A press from the keyboard also moves the focus to the
 * plan, where the arrow keys and Enter set the two corners.
 */
function AddArmButton(): ReactElement {
  const armTool = useArmPorchTool(ADD_PORCH_ARM_TOOL_ID)
  const arm = () => armTool?.()
  const planShown = usePlanShown()
  return (
    <AddPorchPartButton
      label="Add arm"
      unavailableReason={planShown ? undefined : 'Show the plan to add an arm'}
      onPointerPress={arm}
      onKeyboardPress={() => {
        arm()
        focusSelectedProxy()
      }}
    />
  )
}

interface PorchInspectorBodyProps {
  floor: Floor
  porch: Porch
  units: UnitSystem
  site: Project['site']
  dispatch: ElementInspectorProps['dispatch']
}

// Keyed by the porch id where it is rendered, so a refusal never follows the selection.
function PorchInspectorBody({ floor, porch, units, site, dispatch }: PorchInspectorBodyProps) {
  const { refusal, commit, press } = usePressRefusal(dispatch, floor, porch)
  const placement = useStepsPlacement()
  const parametersCommand = (parameters: PorchParameters) =>
    setPorchParameters(floor.id, porch.id, parameters)
  const partProps: PorchPartProps = {
    porch,
    units,
    onCommit: (parameters) => commit(parametersCommand(parameters)),
    onPress: (parameters) => press(parametersCommand(parameters)),
  }
  // Outline commands merge in a drag, but every press of a button is an undo step of its own.
  const pressOutline = (outline: PorchEdge[]) =>
    press(asNewUndoStep(setPorchOutline(floor.id, porch.id, outline)))
  return (
    <Stack gap="space-2">
      <PorchDeckFields {...partProps} plateHeight={porchPlateHeight(porch, floor)} />
      <PorchSupportsGroup {...partProps} />
      <PorchRailingGroup {...partProps} />
      <PorchRoofGroup
        {...partProps}
        northBearing={site?.northBearing}
        onPressOutline={pressOutline}
      />
      <PorchStepsList
        {...porchStepsListProps({ floor, porch, units, site, commit, press, placement })}
      />
      <AddArmButton />
      {refusal === null ? null : <PorchRefusalNotice message={refusal} />}
      <p>Area: {formatArea(porchArea(porch), preferencesForUnits(units))}</p>
    </Stack>
  )
}

export function PorchInspector(props: ElementInspectorProps): ReactElement | null {
  const hosted = hostedPorch(props)
  if (hosted === undefined) return null
  const { floor, porch } = hosted
  return (
    <PorchInspectorBody
      key={porch.id}
      floor={floor}
      porch={porch}
      units={props.project.meta.units}
      site={props.project.site}
      dispatch={props.dispatch}
    />
  )
}
