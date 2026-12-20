import { StairInspector as StairFieldsInspector } from '../../plan/stair-inspector'
import type { ElementInspectorProps } from '../element-editor'

export function StairInspector({ element, project, dispatch }: ElementInspectorProps) {
  // A stair lives on the project, not a floor, so it needs no node or floor lookup.
  const stair = project.stairs.find((candidate) => candidate.id === element.id)
  if (stair === undefined) return null
  return <StairFieldsInspector stair={stair} dispatch={dispatch} />
}
