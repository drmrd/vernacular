import { Fragment, type ReactElement } from 'react'
import {
  defaultFacetWindow,
  BAY_KIND_ID,
  builtinBayTypes,
  facetLengths,
  getEntry,
  preferencesForUnits,
  setBay,
  setBayFacetWindows,
  type Bay,
  type BayChanges,
  type FacetWindowChange,
  type BaySceneNode,
  type Project,
} from '../../../core'
import { Field, Stack } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import type { ElementInspectorProps } from '../element-editor'
import { usePressRefusal, type PressOptions, type PressRefusal } from '../use-press-refusal'
import { BayDefaultWindowFields } from './bay-default-window-fields'
import { BayFacetWindowFields } from './bay-facet-window-fields'
import { BayFinishSection } from './bay-finish-section'
import { BayMeasureFaceChoice } from './bay-measure-face'
import { useBayMeasureFace } from './bay-measure-face-store'
import { BaySizeFields } from './bay-size-fields'
import { useBayTypeChange } from './use-bay-type-change'

interface BayTypeFieldProps {
  node: BaySceneNode
  project: Readonly<Project>
  press: PressRefusal['press']
}

function BayTypeField({ node, project, press }: BayTypeFieldProps): ReactElement {
  const bay = node.values
  const { notice, choose } = useBayTypeChange({ node, project }, press)
  const selectId = `bay-type-${bay.id}`
  return (
    <Field htmlFor={selectId} label="Type" hint={notice} hintRole="status">
      <select id={selectId} value={bay.type} onChange={(event) => choose(event.target.value)}>
        {Object.values(builtinBayTypes.entries).map((bayType) => (
          <option key={bayType.id} value={bayType.id}>
            {bayType.label}
          </option>
        ))}
        {getEntry(builtinBayTypes, bay.type) === undefined ? (
          <option value={bay.type}>{bay.type}</option>
        ) : null}
      </select>
    </Field>
  )
}

interface BaySupportFieldProps {
  bay: Bay
  onChoose: (support: 'bracket' | null) => void
}

function BaySupportField({ bay, onChoose }: BaySupportFieldProps): ReactElement {
  const selectId = `bay-support-${bay.id}`
  return (
    <Field htmlFor={selectId} label="Support">
      <select
        id={selectId}
        value={bay.support ?? 'ground'}
        onChange={(event) => onChoose(event.target.value === 'bracket' ? 'bracket' : null)}
      >
        <option value="ground">On the ground or a bay below</option>
        <option value="bracket">On brackets</option>
      </select>
    </Field>
  )
}

function defaultWindowOnEveryFacet(bay: Bay): FacetWindowChange[] {
  return facetLengths(bay).map((_, facet) => ({ facet, window: defaultFacetWindow(bay) }))
}

interface BayInspectorBodyProps {
  node: BaySceneNode
  project: Readonly<Project>
  dispatch: ElementInspectorProps['dispatch']
}

function BayInspectorBody({ node, project, dispatch }: BayInspectorBodyProps): ReactElement {
  const { values: bay, floorId, hostThickness } = node
  const { refusal, commit, press } = usePressRefusal(dispatch, [bay])
  const preferences = preferencesForUnits(project.meta.units)
  const atFace = { bay, hostThickness, face: useBayMeasureFace(), preferences }
  const change = (changes: BayChanges) => commit(setBay(floorId, bay.id, changes))
  const pressChange = (changes: BayChanges, options?: PressOptions) =>
    press(setBay(floorId, bay.id, changes), options)
  const sizeActions = { onChange: change, onPress: pressChange }
  const windows = (changes: FacetWindowChange[]) => setBayFacetWindows(floorId, bay.id, changes)
  return (
    <Stack gap="space-2">
      <BayTypeField node={node} project={project} press={press} />
      <BaySupportField bay={bay} onChoose={(support) => pressChange({ support })} />
      <BayMeasureFaceChoice />
      <BaySizeFields {...atFace} {...sizeActions} />
      <BayFacetWindowFields
        {...atFace}
        onWindowChange={(windowChange) => commit(windows([windowChange]))}
        onWindowPress={(windowChange) => press(windows([windowChange]))}
      />
      <BayDefaultWindowFields
        bay={bay}
        preferences={preferences}
        onChange={change}
        onPress={pressChange}
        onApplyToAll={() => press(windows(defaultWindowOnEveryFacet(bay)))}
      />
      <LengthField
        inputId={`bay-head-height-${bay.id}`}
        label="Head height"
        valueMm={bay.headHeight}
        preferences={preferences}
        onCommitMm={(headHeight) => change({ headHeight })}
        onClear={() => change({ headHeight: null })}
      />
      {refusal === null ? null : <p role="alert">{refusal}</p>}
    </Stack>
  )
}

/** The type, the sizes and the finish of a bay. The facet walls and windows of the bay are nodes of
 *  it too. */
export function BayInspector({
  nodes,
  project,
  graph,
  dispatch,
}: ElementInspectorProps): ReactElement | null {
  const node = nodes.find((candidate) => candidate.kind === BAY_KIND_ID) as BaySceneNode | undefined
  if (node === undefined) return null
  const { values: bay, floorId } = node
  return (
    <Fragment key={bay.id}>
      <BayInspectorBody node={node} project={project} dispatch={dispatch} />
      <BayFinishSection {...{ bay, floorId, project, graph, dispatch }} />
    </Fragment>
  )
}
