import { useState, type ReactElement } from 'react'
import {
  formatArea,
  porchArea,
  porchPlateHeight,
  type Floor,
  type Porch,
  preferencesForUnits,
  setPorchParameters,
  type PorchParameters,
} from '../../../core'
import { Stack } from '../../design-system'
import { lengthRejectionMessage } from '../../plan/length-rejection-message'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import { PorchDeckFields } from './porch-deck-fields'
import type { PorchPartProps } from './porch-part-props'
import { PorchRailingGroup } from './porch-railing-group'
import { PorchRoofGroup } from './porch-roof-group'
import { PorchSupportsGroup } from './porch-supports-group'

function hostedPorch({ element, nodes, activeFloorId, project }: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined) return undefined
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const porch = floor?.porches?.find((candidate) => candidate.id === element.id)
  if (floor === undefined || porch === undefined) return undefined
  return { floor, porch }
}

const REFUSED_PRESS_MESSAGE = 'The porch rules refused that change.'

interface PorchInspectorBodyProps {
  floor: Floor
  porch: Porch
  units: ElementInspectorProps['project']['meta']['units']
  dispatch: ElementInspectorProps['dispatch']
}

// Keyed by the porch id where it is rendered, so a refusal never follows the selection.
function PorchInspectorBody({ floor, porch, units, dispatch }: PorchInspectorBodyProps) {
  const [refusal, setRefusal] = useState<string | null>(null)
  const changeParameters = (parameters: PorchParameters) =>
    dispatch(setPorchParameters(floor.id, porch.id, parameters))
  const partProps: PorchPartProps = {
    porch,
    units,
    onCommit: (parameters) => {
      changeParameters(parameters)
      setRefusal(null)
    },
    onPress: (parameters) => {
      try {
        changeParameters(parameters)
        setRefusal(null)
      } catch (error) {
        setRefusal(lengthRejectionMessage(error, REFUSED_PRESS_MESSAGE))
      }
    },
  }
  return (
    <Stack gap="space-2">
      <PorchDeckFields {...partProps} plateHeight={porchPlateHeight(porch, floor)} />
      <PorchSupportsGroup {...partProps} />
      <PorchRailingGroup {...partProps} />
      <PorchRoofGroup {...partProps} />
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
      dispatch={props.dispatch}
    />
  )
}
