import { useEffect, useRef } from 'react'
import {
  useEditorSession,
  useSelectedElements,
  useSelectionIds,
  useSurfaceSelection,
} from '../../bridge'
import { elementKey, type ElementRef, type SceneGraph } from '../../core'
import {
  isSameElementAfterChange,
  type ElementInGraph,
} from '../elements/same-element-after-change'
import { paintTargetForSelection } from './entity-surface'

/**
 * Set or clear the active paint surface when the selection changes; `paintTargetForSelection`
 * holds the rule for each kind of selection. A surface that already belongs to the selected
 * entity (for example the face a 3D click picked just before selecting the wall) is kept. The
 * floor, the ceiling, the room walls, or the outside of a whole story is kept while the same entity
 * stays selected, also when that entity is a room that gets another id. An empty or multiple
 * selection clears the surface. The effect fires only when the selection changes, so a surface picked
 * from the panel afterward is not overridden, and the scene graph and the paint are read from the
 * session inside the effect so a change of them does not re-run it.
 */
export function useEntitySurfaceBridge(): void {
  const selectedIds = useSelectionIds()
  const selectedElements = useSelectedElements()
  const surfaceSelection = useSurfaceSelection()
  const session = useEditorSession()
  const lastSelected = useRef<ElementInGraph | null>(null)
  useEffect(() => {
    const graph = session.getSceneGraph()
    const active = surfaceSelection.getActiveSurface()
    const before = lastSelected.current
    const now = onlyElementIn(selectedElements, graph)
    lastSelected.current = now
    const { paint, finishRegions } = session.getProject()
    const change = paintTargetForSelection(selectedIds, active, {
      graph,
      paint,
      finishRegions,
      selectedBefore: idSelectedBefore(before, now),
    })
    if (change.kind === 'select') {
      surfaceSelection.select(change.surface)
    } else if (change.kind === 'clear') {
      surfaceSelection.clear()
    }
  }, [selectedIds, selectedElements, surfaceSelection, session])
}

/** The id of the element that stays selected, as it is now, or else of the one selected before. */
function idSelectedBefore(
  before: ElementInGraph | null,
  now: ElementInGraph | null,
): string | undefined {
  if (before === null) return undefined
  const staysSelected = now !== null && isSameElementAfterChange(before, now)
  return elementKey(staysSelected ? now.element : before.element)
}

/** The one selected element with the scene graph it is in, or null for none or several. */
function onlyElementIn(elements: readonly ElementRef[], graph: SceneGraph): ElementInGraph | null {
  const [element] = elements
  return elements.length === 1 && element !== undefined ? { element, graph } : null
}
