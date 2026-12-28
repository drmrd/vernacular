import type { ReactElement, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  formatArea,
  isPorchSceneNode,
  porchArea,
  porchContextOf,
  porchPlateHeight,
  type Floor,
  type PeriodId,
  type Porch,
  type PorchContext,
  type PorchParameters,
  type Project,
  preferencesForUnits,
  resolvePeriod,
  resolveSurfacePaint,
  setPorchOutline,
  setPorchParameters,
  setPorchRoofForm,
  setPorchRoofGutters,
  type UnitSystem,
} from '../../../core'
import { Stack } from '../../design-system'
import { focusSelectedProxy } from '../../plan/focus-selected-proxy'
import { usePlanShown } from '../../viewport/view-mode'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import { usePressRefusal, type PressRefusal } from '../use-press-refusal'
import { AddPorchPartButton } from './add-porch-part-button'
import { hiddenDeckNotice } from './hidden-deck-notice'
import { PorchDeckFields } from './porch-deck-fields'
import { PorchFinishSection } from './porch-finish-section'
import type { PorchPartProps } from './porch-part-props'
import { PorchRefusalNotice } from './porch-refusal-notice'
import type { PorchGutterGroupProps } from './porch-gutter-group'
import { PorchRailingGroup } from './porch-railing-group'
import { PorchRoofGroup } from './porch-roof-group'
import { ADD_PORCH_ARM_TOOL_ID } from './porch-arm-tool'
import { PorchStepsList } from './porch-steps-list'
import { porchStepsListProps } from './porch-steps-props'
import { PorchSupportsGroup } from './porch-supports-group'
import { useArmPorchTool } from './use-arm-porch-tool'
import type { PorchFloorRef } from './use-show-floor-of-porch'
import { useStepsPlacement } from './use-steps-placement'

function hostedPorch({ element, nodes, activeFloorId, project }: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined || !isPorchSceneNode(node)) return undefined
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const porch = floor?.porches?.find((candidate) => candidate.id === element.id)
  if (floor === undefined || porch === undefined) return undefined
  return { floor, porch, node }
}

/**
 * Arms the placement of an arm on the plan. A press from the keyboard also moves the focus to the
 * plan, where the arrow keys and Enter set the two corners.
 */
function AddArmButton({ porchFloorRef }: { porchFloorRef: PorchFloorRef }): ReactElement {
  const armTool = useArmPorchTool(ADD_PORCH_ARM_TOOL_ID, porchFloorRef)
  const arm = () => armTool?.()
  const planShown = usePlanShown()
  return (
    <AddPorchPartButton
      label="Add arm"
      unavailableReason={planShown ? undefined : 'Show the plan to add an arm'}
      onPointerPress={arm}
      onKeyboardPress={() => {
        // The plan must have drawn the porch of another floor before it can take the focus.
        flushSync(arm)
        focusSelectedProxy()
      }}
    />
  )
}

interface PorchInspectorBodyProps {
  floor: Floor
  porch: Porch
  period: PeriodId
  units: UnitSystem
  site: Project['site']
  context: PorchContext
  dispatch: ElementInspectorProps['dispatch']
  children: ReactNode
}

/** A size goes through the live edit of its field; a press has none and keeps its refusal. */
function gutterChange(
  { floor, porch }: Pick<PorchInspectorBodyProps, 'floor' | 'porch'>,
  { commit, press }: Pick<PressRefusal, 'commit' | 'press'>,
): PorchGutterGroupProps['onChange'] {
  return (gutters, apply) => {
    const command = setPorchRoofGutters(floor.id, porch.id, gutters)
    return apply === undefined ? press(command) : commit(command, apply)
  }
}

// Keyed by the porch id where it is rendered, so a refusal never follows the selection.
function PorchInspectorBody(props: PorchInspectorBodyProps) {
  const { floor, porch, period, units, site, context, dispatch, children } = props
  const { refusal, commit, press } = usePressRefusal(dispatch, [floor, porch])
  const porchFloorRef = { floorId: floor.id, porch }
  const placement = useStepsPlacement(porchFloorRef, context)
  const parametersCommand = (parameters: PorchParameters) =>
    setPorchParameters(floor.id, porch.id, parameters)
  const partProps: PorchPartProps = {
    porch,
    units,
    onCommit: (parameters, apply) => commit(parametersCommand(parameters), apply),
    onPress: (parameters) => press(parametersCommand(parameters)),
  }
  return (
    <Stack gap="space-2">
      <PorchDeckFields
        {...partProps}
        plateHeight={porchPlateHeight(porch, floor)}
        hiddenDeckNotice={hiddenDeckNotice(porch, floor, site)}
      />
      <PorchSupportsGroup {...partProps} />
      <PorchRailingGroup {...partProps} />
      <PorchRoofGroup
        {...partProps}
        northBearing={site?.northBearing}
        period={period}
        onPressOutline={(outline) => press(setPorchOutline(floor.id, porch.id, outline))}
        onPressForm={(change) => press(setPorchRoofForm(floor.id, porch.id, change))}
        onChangeGutters={gutterChange(props, { commit, press })}
      />
      <PorchStepsList
        {...porchStepsListProps({ floor, porch, units, site, context, commit, press, placement })}
      />
      <AddArmButton porchFloorRef={porchFloorRef} />
      {refusal === null ? null : <PorchRefusalNotice message={refusal} />}
      <p>Area: {formatArea(porchArea(porch), preferencesForUnits(units))}</p>
      {children}
    </Stack>
  )
}

export function PorchInspector(props: ElementInspectorProps): ReactElement | null {
  const hosted = hostedPorch(props)
  if (hosted === undefined) return null
  const { floor, porch, node } = hosted
  return (
    <PorchInspectorBody
      key={porch.id}
      floor={floor}
      porch={porch}
      period={resolvePeriod(props.project, floor.id)}
      units={props.project.meta.units}
      site={props.project.site}
      context={porchContextOf(props.project, floor)}
      dispatch={props.dispatch}
    >
      <PorchFinishSection
        porch={porch}
        node={node}
        northBearing={props.project.site?.northBearing}
        treatmentFor={(ref) => resolveSurfacePaint(props.project, ref)}
        recent={[]}
        dispatch={props.dispatch}
      />
    </PorchInspectorBody>
  )
}
