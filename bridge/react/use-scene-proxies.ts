import { useCallback, useMemo, useState } from 'react'
import {
  elementLabels,
  parseElementKey,
  type ElementKindRegistry,
  type SceneGraph,
} from '../../core'
import { type EntityScreenPosition } from '../../engine'
import { useSelection, useSelectionIds } from './selection-context'
import { useCatalogNames } from './use-catalog-names'

// The accessibility proxy state: the live projected screen positions (fed by the in-canvas
// projector), joined with element labels, plus the shared selection the proxies read and
// write. The positions are session view state, like the camera.
export function useSceneProxies(graph: SceneGraph, kinds: ElementKindRegistry) {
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
      const element = parseElementKey(id)
      if (element === null) return
      if (additive) {
        selection.toggle(element)
      } else {
        selection.select(element)
      }
    },
    [selection],
  )
  return { proxies, selectedIds, onSelect, setPositions }
}
