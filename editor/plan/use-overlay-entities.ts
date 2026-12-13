import { useMemo } from 'react'
import { elementLabels, type SceneGraph, type UnitPreferences } from '../../core'
import type { EditLayer } from '../tools/edit-layer-context'
import { scopeSceneToLayer } from './edit-layer-scope'
import { useElementKinds } from './element-kinds-context'
import { overlayEntities, type OverlayEntity } from './overlay-entities'

const NO_HIDDEN_NODES: ReadonlySet<string> = new Set()

export interface OverlayEntitiesInput {
  graph: SceneGraph
  /** The whole building's graph, which numbers each label. Absent, the drawn graph does. */
  buildingGraph?: SceneGraph | undefined
  /** The nodes the plan does not draw. Absent, every node is drawn. */
  hiddenNodeIds?: ReadonlySet<string> | undefined
  layer: EditLayer
  selectedIds: ReadonlySet<string>
  preferences: UnitPreferences
}

/** The proxies of the elements drawn on the plan that the active edit layer leaves selectable. */
export function useOverlayEntities(input: OverlayEntitiesInput): OverlayEntity[] {
  const { graph, layer, selectedIds, preferences } = input
  const { buildingGraph = graph, hiddenNodeIds = NO_HIDDEN_NODES } = input
  const kinds = useElementKinds()
  const labels = useMemo(() => elementLabels(buildingGraph, kinds), [buildingGraph, kinds])
  return overlayEntities({
    graph: scopeSceneToLayer(graph, layer),
    kinds,
    hiddenNodeIds,
    labels,
    selectedKeys: selectedIds,
    preferences,
  })
}
