import {
  edgeKindsForForm,
  roofFormOf,
  roofFormsFor,
  setRoofEdgeKinds,
  type Roof,
  type RoofForm,
} from '../../../core'
import { Button, Stack } from '../../design-system'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

const FORM_LABELS: Record<RoofForm, string> = { hip: 'Hip', gable: 'Gable', shed: 'Shed' }

interface RoofFormButtonsProps {
  roof: Roof
  onChoose: (form: RoofForm) => void
}

function RoofFormButtons({ roof, onChoose }: RoofFormButtonsProps) {
  const currentForm = roofFormOf(roof.outline)
  return (
    <div role="group" aria-label="Form">
      {roofFormsFor(roof.outline).map((form) => (
        <Button key={form} aria-pressed={form === currentForm} onClick={() => onChoose(form)}>
          {FORM_LABELS[form]}
        </Button>
      ))}
      {currentForm === 'mixed' ? <span>Mixed</span> : null}
    </div>
  )
}

export function RoofInspector({
  element,
  nodes,
  activeFloorId,
  project,
  dispatch,
}: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined) return null
  const floor = project.floors.find((candidate) => candidate.id === node.floorId)
  const roof = floor?.roofs?.find((candidate) => candidate.id === element.id)
  if (floor === undefined || roof === undefined) return null
  const choose = (form: RoofForm) => {
    if (form === roofFormOf(roof.outline)) return
    dispatch(setRoofEdgeKinds(floor.id, roof.id, edgeKindsForForm(roof.outline, form)))
  }
  return (
    <Stack gap="space-2">
      <RoofFormButtons roof={roof} onChoose={choose} />
    </Stack>
  )
}
