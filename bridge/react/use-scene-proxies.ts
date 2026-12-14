import { useCallback, useMemo, useState } from 'react'
import { elementLabels, type ElementKindRegistry } from '../../core'
import { type EntityScreenPosition } from '../../engine'
import { pickByKey } from '../selection/pick-by-key'
import { useSelection, useSelectionIds } from './selection-context'
import { useCatalogNames } from './use-catalog-names'
import { useSceneGraph } from './use-scene-graph'

/**
 * The 3D proxies: a label and a screen position for each element the engine reports. The
 * labels are numbered in the building graph of the session, as the plan proxies are, so an
 * element has one name in both views; a mesh with no label belongs to no element and gets no
 * proxy. The positions are session view state, like the camera,
 * and the proxies read and write the shared selection.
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
    () =>
      positions.flatMap((p) => {
        const label = labels.get(p.id)
        return label === undefined ? [] : [{ id: p.id, x: p.x, y: p.y, label }]
      }),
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
