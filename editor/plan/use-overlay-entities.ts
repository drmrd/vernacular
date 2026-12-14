import { type SceneGraph, type UnitPreferences } from '../../core'
import { useElementEditors } from '../elements/element-editors-context'
import { useElementLabels } from '../elements/use-element-labels'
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
  const editors = useElementEditors()
  const labels = useElementLabels(buildingGraph)
  return overlayEntities({
    graph: scopeSceneToLayer(graph, layer),
    kinds,
    editors,
    hiddenNodeIds,
    labels,
    selectedKeys: selectedIds,
    preferences,
  })
}
