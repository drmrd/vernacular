import { StairInspector as StairFieldsInspector } from '../../plan/stair-inspector'
import type { ElementInspectorProps } from '../element-editor'

export function StairInspector({ element, project, dispatch }: ElementInspectorProps) {
  // A stair lives on the project, not a floor, so it needs no node or floor lookup.
  const stair = project.stairs.find((candidate) => candidate.id === element.id)
  if (stair === undefined) return null
  return (
    // The key remounts the fields when an undo restores a different rotation;
    // the angle field seeds at mount.
    <StairFieldsInspector key={`${stair.id}:${stair.rotation}`} stair={stair} dispatch={dispatch} />
  )
}
