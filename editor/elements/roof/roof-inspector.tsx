import {
  edgeKindsWithRidgeTurned,
  isRoofSceneNode,
  resolveSurfacePaint,
  resolvePeriod,
  roofFormsFor,
  roofParametersOf,
  roofParametersWithoutPlateHeight,
  roofPlateBelowWalls,
  roofPlateHeight,
  roofShapeOf,
  setRoofEdgeKinds,
  setRoofParameters,
  type Roof,
  type RoofForm,
  type RoofParameters,
  type RoofShape,
} from '../../../core'
import { Button, Segmented, Stack } from '../../design-system'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import { RoofFinishSection } from './roof-finish-section'
import { RoofGableNotices } from './roof-gable-notices'
import { RoofParameterFields } from './roof-parameter-fields'
import { roofShapeChangeCommand, type RoofShapeChoice } from './roof-shape-change'
import { RoofWallSides } from './roof-wall-sides'

const SHAPE_LABELS: Record<RoofShapeChoice, string> = {
  hip: 'Hip',
  mansard: 'Mansard',
  gable: 'Gable',
  gambrel: 'Gambrel',
  shed: 'Shed',
}

// Mansard follows Hip and Gambrel follows Gable, wherever the outline can take the plain form.
function shapesFor(forms: readonly RoofForm[]): RoofShapeChoice[] {
  return forms.flatMap((form): RoofShapeChoice[] => {
    if (form === 'hip') return ['hip', 'mansard']
    return form === 'gable' ? ['gable', 'gambrel'] : [form]
  })
}

interface RoofFormPickerProps {
  roof: Roof
  currentShape: RoofShape
  onChoose: (shape: RoofShapeChoice) => void
}

function RoofFormPicker({ roof, currentShape, onChoose }: RoofFormPickerProps) {
  const shapes = shapesFor(roofFormsFor(roof.outline))
  return (
    <Stack direction="horizontal" gap="space-2">
      {/* Hidden from assistive tech: the Segmented group already names itself "Form". */}
      <span aria-hidden="true">Form</span>
      <Segmented
        label="Form"
        wrap
        options={shapes.map((shape) => ({ value: shape, label: SHAPE_LABELS[shape] }))}
        value={currentShape}
        onSelect={(value) => {
          const shape = shapes.find((candidate) => candidate === value)
          if (shape !== undefined) onChoose(shape)
        }}
      />
      {currentShape === 'mixed' ? <span>Mixed</span> : null}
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
  project: ElementInspectorProps['project']
  dispatch: InspectorDispatch
}

function RoofShapeControls({ roof, floorId, project, dispatch }: RoofShapeControlsProps) {
  const currentShape = roofShapeOf(roof)
  const choose = (shape: RoofShapeChoice) => {
    if (shape === currentShape) return
    const period = resolvePeriod(project, floorId)
    dispatch(roofShapeChangeCommand({ floorId, roof, period }, shape))
  }
  const turned = edgeKindsWithRidgeTurned(roof.outline)
  const turnRidge = () => dispatch(setRoofEdgeKinds(floorId, roof.id, turned))
  return (
    <>
      <RoofFormPicker roof={roof} currentShape={currentShape} onChoose={choose} />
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
      <RoofShapeControls roof={roof} floorId={floor.id} project={project} dispatch={dispatch} />
      <RoofWallSides roof={roof} floorId={floor.id} project={project} dispatch={dispatch} />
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
