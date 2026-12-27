import { useEffect, useRef } from 'react'
import {
  useEditorSession,
  useSelectedElements,
  useSelectionIds,
  useSurfaceSelection,
} from '../../bridge'
import type { ElementRef, SceneGraph } from '../../core'
import {
  isSameElementAfterChange,
  type ElementInGraph,
} from '../elements/same-element-after-change'
import { isSurfaceOfSelection, paintTargetForSelection } from './entity-surface'

/**
 * Set or clear the active paint surface when the selection changes; `paintTargetForSelection`
 * holds the rule for each kind of selection. A surface that already belongs to the selected
 * entity (for example the face a 3D click picked just before selecting the wall) is kept. The
 * floor or ceiling of a whole story is kept only while the same room stays selected, also when
 * that room gets another id. An empty or multiple selection clears the surface. The effect fires only
 * when the selection changes, so a surface picked from the panel afterward is not overridden, and the
 * scene graph and the paint are read from the session inside the effect so a change of them does not
 * re-run it.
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
    const isSameSelection = before !== null && now !== null && isSameElementAfterChange(before, now)
    if (isSameSelection && active !== null && isSurfaceOfSelection(active, selectedIds, graph)) {
      return
    }
    const change = paintTargetForSelection(selectedIds, active, {
      graph,
      paint: session.getProject().paint,
    })
    if (change.kind === 'select') {
      surfaceSelection.select(change.surface)
    } else if (change.kind === 'clear') {
      surfaceSelection.clear()
    }
  }, [selectedIds, selectedElements, surfaceSelection, session])
}

/** The one selected element with the scene graph it is in, or null for none or several. */
function onlyElementIn(elements: readonly ElementRef[], graph: SceneGraph): ElementInGraph | null {
  const [element] = elements
  return elements.length === 1 && element !== undefined ? { element, graph } : null
}
