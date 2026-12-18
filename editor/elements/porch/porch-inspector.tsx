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
  return (
    <Stack key={porch.id} gap="space-2">
      <PorchDeckFields
        porch={porch}
        units={units}
        plateHeight={porchPlateHeight(porch, floor)}
        onCommit={changeParameters}
        onPress={changeParameters}
      />
      <PorchSupportsGroup
        porch={porch}
        units={units}
        onCommit={changeParameters}
        onPress={changeParameters}
      />
      <PorchRailingGroup
        porch={porch}
        units={units}
        onCommit={changeParameters}
        onPress={changeParameters}
      />
      <PorchRoofGroup
        porch={porch}
        units={units}
        onCommit={changeParameters}
        onPress={changeParameters}
      />
      <p>Area: {formatArea(porchArea(porch), preferencesForUnits(units))}</p>
    </Stack>
  )
}
