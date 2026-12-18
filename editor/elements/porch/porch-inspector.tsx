import { useState, type ReactElement } from 'react'
import {
  formatArea,
  porchArea,
  porchFlights,
  porchLevels,
  porchPlateHeight,
  type Command,
  type Floor,
  type Porch,
  type PorchParameters,
  type PorchSteps,
  type Project,
  preferencesForUnits,
  resolveGradeElevation,
  setPorchParameters,
  setPorchSteps,
  type UnitSystem,
} from '../../../core'
import { Stack } from '../../design-system'
import { lengthRejectionMessage } from '../../plan/length-rejection-message'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import { PorchDeckFields } from './porch-deck-fields'
import type { PorchPartProps } from './porch-part-props'
import { PorchRailingGroup } from './porch-railing-group'
import { PorchRoofGroup } from './porch-roof-group'
import { PorchStepsList } from './porch-steps-list'
import { PorchSupportsGroup } from './porch-supports-group'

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
  press: (command: Command) => void
  clear: () => void
}

/** Dispatches a press, and keeps the rule's sentence when a refusal comes back instead of throwing. */
function usePressRefusal(dispatch: (command: Command) => void): PressRefusal {
  const [refusal, setRefusal] = useState<string | null>(null)
  const clear = () => setRefusal(null)
  const press = (command: Command) => {
    try {
      dispatch(command)
      clear()
    } catch (error) {
      setRefusal(lengthRejectionMessage(error, UNAPPLIED_PRESS_MESSAGE))
    }
  }
  return { refusal, press, clear }
}

interface PorchInspectorBodyProps {
  floor: Floor
  porch: Porch
  units: UnitSystem
  site: Project['site']
  dispatch: ElementInspectorProps['dispatch']
}

function hasNoRisers(porch: Porch, floor: Floor, site: Project['site']): boolean {
  const levels = porchLevels(porch, { floor, gradeElevation: resolveGradeElevation(site) })
  return porchFlights(porch, levels).some((flight) => flight.riserCount === 0)
}

// Keyed by the porch id where it is rendered, so a refusal never follows the selection.
function PorchInspectorBody({ floor, porch, units, site, dispatch }: PorchInspectorBodyProps) {
  const { refusal, press, clear } = usePressRefusal(dispatch)
  const parametersCommand = (parameters: PorchParameters) =>
    setPorchParameters(floor.id, porch.id, parameters)
  const partProps: PorchPartProps = {
    porch,
    units,
    onCommit: (parameters) => {
      dispatch(parametersCommand(parameters))
      clear()
    },
    onPress: (parameters) => press(parametersCommand(parameters)),
  }
  const commitSteps = (steps: PorchSteps[]) => {
    dispatch(setPorchSteps(floor.id, porch.id, steps))
    clear()
  }
  return (
    <Stack gap="space-2">
      <PorchDeckFields {...partProps} plateHeight={porchPlateHeight(porch, floor)} />
      <PorchSupportsGroup {...partProps} />
      <PorchRailingGroup {...partProps} />
      <PorchRoofGroup {...partProps} />
      <PorchStepsList
        porch={porch}
        units={units}
        northBearing={site?.northBearing}
        noRisers={hasNoRisers(porch, floor, site)}
        canAdd
        onCommitSteps={commitSteps}
        onRemove={clear}
        onAdd={clear}
      />
      {refusal === null ? null : <p role="alert">{refusal}</p>}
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
