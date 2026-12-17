import {
  edgeKindsForForm,
  edgeKindsWithRidgeTurned,
  isRoofSceneNode,
  resolveSurfacePaint,
  roofFormOf,
  roofFormsFor,
  roofParametersOf,
  roofParametersWithoutPlateHeight,
  roofPlateBelowWalls,
  roofPlateHeight,
  setRoofEdgeKinds,
  setRoofParameters,
  type Roof,
  type RoofForm,
  type RoofParameters,
} from '../../../core'
import { Button, Segmented, Stack } from '../../design-system'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import { RoofFinishSection } from './roof-finish-section'
import { RoofGableNotices } from './roof-gable-notices'
import { RoofParameterFields } from './roof-parameter-fields'

const FORM_LABELS: Record<RoofForm, string> = { hip: 'Hip', gable: 'Gable', shed: 'Shed' }

interface RoofFormPickerProps {
  roof: Roof
  currentForm: RoofForm | 'mixed'
  onChoose: (form: RoofForm) => void
}

function RoofFormPicker({ roof, currentForm, onChoose }: RoofFormPickerProps) {
  const forms = roofFormsFor(roof.outline)
  return (
    <Stack direction="horizontal" gap="space-2">
      {/* Hidden from assistive tech: the Segmented group already names itself "Form". */}
      <span aria-hidden="true">Form</span>
      <Segmented
        label="Form"
        options={forms.map((form) => ({ value: form, label: FORM_LABELS[form] }))}
        value={currentForm}
        onSelect={(value) => {
          const form = forms.find((candidate) => candidate === value)
          if (form !== undefined) onChoose(form)
        }}
      />
      {currentForm === 'mixed' ? <span>Mixed</span> : null}
    </Stack>
  )
}

function sameKinds(roof: Roof, turned: ReturnType<typeof edgeKindsWithRidgeTurned>): boolean {
  return roof.outline.every((edge) => turned[edge.id] === edge.kind)
}

function hostedRoof({ element, nodes, activeFloorId, project }: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined) return undefined
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const roof = floor?.roofs?.find((candidate) => candidate.id === element.id)
  if (floor === undefined || roof === undefined) return undefined
  return { floor, roof, node }
}

type InspectorDispatch = ElementInspectorProps['dispatch']

interface RoofShapeControlsProps {
  roof: Roof
  floorId: string
  dispatch: InspectorDispatch
}

function RoofShapeControls({ roof, floorId, dispatch }: RoofShapeControlsProps) {
  const currentForm = roofFormOf(roof.outline)
  const choose = (form: RoofForm) => {
    if (form === currentForm) return
    dispatch(setRoofEdgeKinds(floorId, roof.id, edgeKindsForForm(roof.outline, form)))
  }
  const turned = edgeKindsWithRidgeTurned(roof.outline)
  const turnRidge = () => dispatch(setRoofEdgeKinds(floorId, roof.id, turned))
  return (
    <>
      <RoofFormPicker roof={roof} currentForm={currentForm} onChoose={choose} />
      <Button disabled={sameKinds(roof, turned)} onClick={turnRidge}>
        Turn ridge
      </Button>
    </>
  )
}

export function RoofInspector(props: ElementInspectorProps) {
  const { project, dispatch } = props
  const hosted = hostedRoof(props)
  if (hosted === undefined) return null
  const { floor, roof, node } = hosted
  const edgesAboveAnotherRoof = isRoofSceneNode(node) ? node.edgesAboveAnotherRoof : []
  const changeParameters = (changes: Partial<RoofParameters>) =>
    dispatch(setRoofParameters(floor.id, roof.id, { ...roofParametersOf(roof), ...changes }))
  const useWallHeight = () =>
    dispatch(setRoofParameters(floor.id, roof.id, roofParametersWithoutPlateHeight(roof)))
  return (
    <Stack gap="space-2">
      <RoofShapeControls roof={roof} floorId={floor.id} dispatch={dispatch} />
      <RoofParameterFields
        key={roof.id}
        roof={roof}
        units={project.meta.units}
        plateHeight={roofPlateHeight(roof, floor)}
        plateBelowWalls={roofPlateBelowWalls(roof, floor)}
        onChange={changeParameters}
        onUseWallHeight={useWallHeight}
      />
      <RoofGableNotices
        roof={roof}
        edgeIds={edgesAboveAnotherRoof}
        northBearing={project.site?.northBearing}
      />
      <RoofFinishSection
        roof={roof}
        treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
        recent={[]}
        dispatch={dispatch}
      />
    </Stack>
  )
}
