import { useCallback, useMemo, useState } from 'react'
import { elementLabels, type ElementKindRegistry } from '../../core'
import { type EntityScreenPosition } from '../../engine'
import { pickByKey } from '../selection/pick-by-key'
import { useSelection, useSelectionIds } from './selection-context'
import { useCatalogNames } from './use-catalog-names'
import { useSceneGraph } from './use-scene-graph'

// The accessibility proxy state: the live projected screen positions (fed by the in-canvas
// projector), joined with element labels, plus the shared selection the proxies read and
// write. The positions are session view state, like the camera.
/**
 * The 3D proxies: a label and a screen position for each element the engine reports. The
 * labels are numbered in the building graph of the session, as the plan proxies are, so an
 * element has one name in both views.
 */
export function useSceneProxies(kinds: ElementKindRegistry) {
  const graph = useSceneGraph()
  const [positions, setPositions] = useState<EntityScreenPosition[]>([])
  const selection = useSelection()
  const selectedIds = useSelectionIds()
  const catalogNames = useCatalogNames()
  const labels = useMemo(
    () => elementLabels(graph, kinds, { assetNames: catalogNames }),
    [graph, kinds, catalogNames],
  )
  const proxies = useMemo(
    () => positions.map((p) => ({ id: p.id, x: p.x, y: p.y, label: labels.get(p.id) ?? p.id })),
    [positions, labels],
  )
  const onSelect = useCallback(
    (id: string, additive: boolean) => {
      pickByKey(selection, id, additive)
    },
    [selection],
  )
  return { proxies, selectedIds, onSelect, setPositions }
}
