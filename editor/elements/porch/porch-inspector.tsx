import type { ReactElement } from 'react'
import {
  formatArea,
  porchArea,
  porchPlateHeight,
  preferencesForUnits,
  setPorchParameters,
  type PorchParameters,
} from '../../../core'
import { Stack } from '../../design-system'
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

export function PorchInspector(props: ElementInspectorProps): ReactElement | null {
  const { project, dispatch } = props
  const hosted = hostedPorch(props)
  if (hosted === undefined) return null
  const { floor, porch } = hosted
  const units = project.meta.units
  const changeParameters = (parameters: PorchParameters) =>
    dispatch(setPorchParameters(floor.id, porch.id, parameters))
  const partProps: PorchPartProps = {
    porch,
    units,
    onCommit: changeParameters,
    onPress: changeParameters,
  }
  return (
    <Stack key={porch.id} gap="space-2">
      <PorchDeckFields {...partProps} plateHeight={porchPlateHeight(porch, floor)} />
      <PorchSupportsGroup {...partProps} />
      <PorchRailingGroup {...partProps} />
      <PorchRoofGroup {...partProps} />
      <p>Area: {formatArea(porchArea(porch), preferencesForUnits(units))}</p>
    </Stack>
  )
}
