import { OpeningInspector as OpeningFieldsInspector } from '../../plan/opening-inspector'
import {
  floorBays,
  floorOpenings,
  modelOpeningById,
  selectedOpeningContext,
} from '../../plan/opening-inspector-context'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

export function OpeningInspector({
  element,
  nodes,
  project,
  graph,
  activeFloorId,
  dispatch,
}: ElementInspectorProps) {
  const node = nodeForFloor(nodes, activeFloorId)
  if (node === undefined) return null
  const selectedOpening = modelOpeningById(element.id, project, node.floorId)
  if (selectedOpening === null) return null
  const { opening } = selectedOpening
  return (
    // Key on the opening's editable values so the inspector remounts when the selected
    // opening changes or an undo restores different ones; its dimension fields seed from
    // the opening at mount and never re-read it afterwards.
    <OpeningFieldsInspector
      key={`${opening.id}:${opening.width}:${opening.height}:${opening.sillHeight}:${opening.type}`}
      {...selectedOpeningContext(selectedOpening, graph)}
      units={project.meta.units}
      siblingOpenings={floorOpenings(project, selectedOpening.floorId)}
      siblingBays={floorBays(project, selectedOpening.floorId)}
      dispatch={dispatch}
    />
  )
}
