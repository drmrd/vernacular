import { useMemo } from 'react'
import {
  edgeKindsWithRidgeTurned,
  endsJoiningAnotherRoof,
  isRoofSceneNode,
  preferencesForUnits,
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
  type Floor,
  type Roof,
  type RoofForm,
  type RoofParameters,
  type RoofSceneNode,
} from '../../../core'
import { Button, Stack } from '../../design-system'
import type { ApplyCommand } from '../../plan/use-live-edit'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'
import type { RoofFinishParts } from './roof-finish-options'
import { RoofFinishSection } from './roof-finish-section'
import { RoofFormButtons } from './roof-form-buttons'
import { RoofGableNotices } from './roof-gable-notices'
import { RoofGutterGroup } from './roof-gutter-group'
import { RoofParameterFields } from './roof-parameter-fields'
import {
  currentShapePressCommand,
  roofInShape,
  roofShapeChangeCommand,
  type RoofShapeChoice,
} from './roof-shape-change'
import { RoofWallSides } from './roof-wall-sides'

// Mansard follows Hip and Gambrel follows Gable, wherever the outline can take the plain form.
function shapesFor(forms: readonly RoofForm[]): RoofShapeChoice[] {
  return forms.flatMap((form): RoofShapeChoice[] => {
    if (form === 'hip') return ['hip', 'mansard']
    return form === 'gable' ? ['gable', 'gambrel'] : [form]
  })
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
  floor: Floor
  project: ElementInspectorProps['project']
  dispatch: InspectorDispatch
}

function RoofShapeControls({ roof, floor, project, dispatch }: RoofShapeControlsProps) {
  const joinedEnds = useMemo(() => endsJoiningAnotherRoof(roof, floor), [roof, floor])
  const shapes = shapesFor(roofFormsFor(roof.outline, joinedEnds))
  const shapeRead = roofShapeOf(roof, joinedEnds)
  const currentShape = shapes.find((shape) => shape === shapeRead) ?? 'mixed'
  const choose = (shape: RoofShapeChoice) => {
    const period = resolvePeriod(project, floor.id)
    const host = { floorId: floor.id, roof, period, joinedEnds }
    const joinedInShape = () => endsJoiningAnotherRoof(roofInShape(roof, period, shape), floor)
    const command =
      shape === currentShape
        ? currentShapePressCommand(host, shape)
        : roofShapeChangeCommand({ ...host, joinedEnds: joinedInShape() }, shape)
    if (command !== undefined) dispatch(command)
  }
  const turned = edgeKindsWithRidgeTurned(roof.outline, joinedEnds)
  const turnRidge = () => dispatch(setRoofEdgeKinds(floor.id, roof.id, turned))
  return (
    <>
      <RoofFormButtons label="Form" shapes={shapes} currentShape={currentShape} onChoose={choose} />
      <Button disabled={sameKinds(roof, turned)} onClick={turnRidge}>
        Turn ridge
      </Button>
    </>
  )
}

function finishPartsOf(
  { gableWalls, soffits, fascias, eaveEnds }: RoofSceneNode,
  project: ElementInspectorProps['project'],
): RoofFinishParts {
  return {
    gableWalls,
    hasTrim: [soffits, fascias, eaveEnds].some((pieces) => pieces.length > 0),
    northBearing: project.site?.northBearing,
    preferences: preferencesForUnits(project.meta.units),
  }
}

export function RoofInspector(props: ElementInspectorProps) {
  const { project, dispatch } = props
  const hosted = hostedRoof(props)
  if (hosted === undefined) return null
  const { floor, roof, node } = hosted
  const edgesAboveAnotherRoof = isRoofSceneNode(node) ? node.edgesAboveAnotherRoof : []
  const changeParameters = (changes: Partial<RoofParameters>, apply: ApplyCommand) =>
    apply(setRoofParameters(floor.id, roof.id, { ...roofParametersOf(roof), ...changes }))
  const useWallHeight = () =>
    dispatch(setRoofParameters(floor.id, roof.id, roofParametersWithoutPlateHeight(roof)))
  return (
    <Stack gap="space-2">
      <RoofShapeControls roof={roof} floor={floor} project={project} dispatch={dispatch} />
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
      <RoofGutterGroup roof={roof} floorId={floor.id} project={project} dispatch={dispatch} />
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
        parts={isRoofSceneNode(node) ? finishPartsOf(node, project) : undefined}
      />
    </Stack>
  )
}
