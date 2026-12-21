import type { ReactElement } from 'react'
import {
  BAY_KIND_ID,
  builtinBayTypes,
  preferencesForUnits,
  setBay,
  setBayFacetWindows,
  type Bay,
  type BayChanges,
  type BaySceneNode,
  type UnitSystem,
} from '../../../core'
import { Field, Stack } from '../../design-system'
import type { ElementInspectorProps } from '../element-editor'
import { BayFacetWindowFields } from './bay-facet-window-fields'
import { BayMeasureFaceChoice } from './bay-measure-face'
import { useBayMeasureFace } from './bay-measure-face-store'
import { BaySizeFields } from './bay-size-fields'

function BayTypeField({ bay }: { bay: Bay }): ReactElement {
  const selectId = `bay-type-${bay.id}`
  return (
    <Field htmlFor={selectId} label="Type">
      <select id={selectId} defaultValue={bay.type}>
        {Object.values(builtinBayTypes.entries).map((bayType) => (
          <option key={bayType.id} value={bayType.id}>
            {bayType.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

interface BayInspectorBodyProps {
  node: BaySceneNode
  units: UnitSystem
  dispatch: ElementInspectorProps['dispatch']
}

function BayInspectorBody({ node, units, dispatch }: BayInspectorBodyProps): ReactElement {
  const { values: bay, floorId, hostThickness } = node
  const face = useBayMeasureFace()
  const change = (changes: BayChanges) => dispatch(setBay(floorId, bay.id, changes))
  return (
    <Stack gap="space-2">
      <BayTypeField bay={bay} />
      <BayMeasureFaceChoice />
      <BaySizeFields
        bay={bay}
        hostThickness={hostThickness}
        face={face}
        preferences={preferencesForUnits(units)}
        onChange={change}
      />
      <BayFacetWindowFields
        bay={bay}
        hostThickness={hostThickness}
        face={face}
        preferences={preferencesForUnits(units)}
        onWindowChange={(windowChange) =>
          dispatch(setBayFacetWindows(floorId, bay.id, [windowChange]))
        }
      />
    </Stack>
  )
}

/** The type and the sizes of a bay. The facet walls and windows of the bay are nodes of it too. */
export function BayInspector({
  nodes,
  project,
  dispatch,
}: ElementInspectorProps): ReactElement | null {
  const node = nodes.find((candidate) => candidate.kind === BAY_KIND_ID) as BaySceneNode | undefined
  if (node === undefined) return null
  return (
    <BayInspectorBody
      key={node.values.id}
      node={node}
      units={project.meta.units}
      dispatch={dispatch}
    />
  )
}
