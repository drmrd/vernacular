import { useMemo } from 'react'
import { useCatalogNames } from '../../bridge'
import { elementLabels, type SceneGraph, type UnitPreferences } from '../../core'
import type { EditLayer } from '../tools/edit-layer-context'
import { scopeSceneToLayer } from './edit-layer-scope'
import { useElementKinds } from './element-kinds-context'
import { overlayEntities, type OverlayEntity } from './overlay-entities'

export interface OverlayEntitiesInput {
  graph: SceneGraph
  /** The whole building's graph, which numbers each label. */
  buildingGraph: SceneGraph
  /** The nodes the plan does not draw. */
  hiddenNodeIds: ReadonlySet<string>
  layer: EditLayer
  selectedIds: ReadonlySet<string>
  preferences: UnitPreferences
}

/** The proxies of the elements drawn on the plan that the active edit layer leaves selectable. */
export function useOverlayEntities(input: OverlayEntitiesInput): OverlayEntity[] {
  const { graph, buildingGraph, hiddenNodeIds, layer, selectedIds, preferences } = input
  const kinds = useElementKinds()
  const assetNames = useCatalogNames()
  const labels = useMemo(
    () => elementLabels(buildingGraph, kinds, { assetNames }),
    [buildingGraph, kinds, assetNames],
  )
  return overlayEntities({
    graph: scopeSceneToLayer(graph, layer),
    kinds,
    hiddenNodeIds,
    labels,
    selectedKeys: selectedIds,
    preferences,
  })
}
