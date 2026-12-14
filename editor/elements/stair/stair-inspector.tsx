import { StairInspector as StairFieldsInspector } from '../../plan/stair-inspector'
import type { ElementInspectorProps } from '../element-editor'

export function StairInspector({ element, project, dispatch }: ElementInspectorProps) {
  const stair = project.stairs.find((candidate) => candidate.id === element.id)
  if (stair === undefined) return null
  return (
    // Key on the stair id and rotation so the inspector remounts when the selection
    // changes or an undo restores a different rotation; its angle field seeds at mount.
    <StairFieldsInspector key={`${stair.id}:${stair.rotation}`} stair={stair} dispatch={dispatch} />
  )
}
